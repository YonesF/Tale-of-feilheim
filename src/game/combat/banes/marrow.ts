/**
 * The Marrow Queen's bane (T-165): Her heart is in it. She wrings the heart in her rib-cage belly and the orchard's marrow
 * vessels tear up through the sand where you stand, trained like an espalier: a vein along the sand, bone-sheathed stems
 * every BAY px, and a crown vein roofing every other bay. Each squeeze shoves a fist of hot marrow (a clot) out through the
 * plumbing, splitting at every joint: along the sand, up every stem, over every crown. Open bay: hop the clot under you.
 * Roofed bay: keep your feet down and dash through it. A double beat (lub-dub) cannot be dashed: be in an open bay for it.
 *
 * The network is a tree measured by path distance p from its root, the near stem's foot (x0): the RUNNER on the sand at
 * x0 + w * p (p 0 .. BAY * NB); STEM i at height z, p = BAY * i + z (z 0 .. STEM_H); the CROWN over bay j (roofed bays
 * only) at CROWN_Y up, offset e from stem j's top, p = BAY * j + STEM_H + e (e 0 .. BAY). A clot's head is at
 * p = V * (age - tau) and it is CLOT long: wherever that stretch of p lies on the network, it hurts.
 *
 * The count-in: every beat after the first is heard and seen once ahead, COUNT_LEAD s early and at its real spacing, so
 * before the warning ends the heart plays what is coming: lub (rage 0), lub-dub (rage 1 and 2: a double is coming).
 *
 * Counterplay. Outside the trellis nothing reaches you: past its far stem, or (when it stands round her) beyond it on
 * either side. Her side is no exit: the near stem stands just past her legs. In an open bay stand clear of the stems and
 * hop each clot. Under a crown keep your feet down and dash through a single clot. On the double, be in an open bay.
 * Ledges: a cast only knows c.floor(), and the Colosseum's ledges are one-way, so the trellis cannot see them. A low ledge
 * (32 px) under a crown puts you inside the crown's band: drop off it or step to an open bay. The high ledge (64 px) is
 * over everything; getting there takes two jumps and leaves her out of reach for the whole bane.
 *
 * Shots: the trellis (everything seen, every wound), and one dmg-0 shot per later beat that only carries sound: its strike
 * is that beat's thud, and its 'more' at -COUNT_LEAD is that beat's count-in thud.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';

// ── Tuning knobs ──
/** Bay width: distance between stems (px). The answer to a bay is decided over this span. */
const BAY = 64;
/** Stem height (px): how far up a clot climbs before a crown or a dead end. */
const STEM_H = 44;
/** Height of the crown vein's middle above the sand (px): over a standing wanderer's head, under a hop's. */
const CROWN_Y = 46;
/** Half the crown's hurt thickness (px): its box runs CROWN_Y - 6 to CROWN_Y + 6 up. */
const CROWN_HALF = 6;
/** Height of the runner's hurt box (px): what a hop must clear. */
const RUNNER_H = 10;
/** Half a stem's hurt width (px). */
const STEM_HALF = 6;
/** A clot's length along the vessel (px). */
const CLOT = 16;
/** Gap between her middle and the trellis's near stem (px): past her drawn legs and brood ribs, so she never stands in it. */
const GAP = 72;
/** Room kept from the walls (px). */
const MARGIN = 12;
/** Fewest and most bays. */
const MIN_BAYS = 2;
const MAX_BAYS = 4;
/** Clot speed along the network by rage 0, 1, 2 (px/s). */
const SPEED = [165, 175, 185] as const;
/**
 * When each clot enters the network after the warning ends, by rage (s): lub ... lub, lub ... lub-dub, and a quicker
 * lub .. lub-dub. A double never opens the bane, so it is always counted in. Every later beat must lie between
 * COUNT_LEAD - 0.85 (so its shot stands before its count-in at the shortest warning, 0.9 s) and COUNT_LEAD - 0.15.
 */
const BEATS = [[0, 0.9], [0, 0.85, 1.09], [0, 0.6, 0.82]] as const;
/** How far ahead each later beat is counted in (s): heard as its shot's 'more' and seen on the heart and the trellis. */
const COUNT_LEAD = 1.3;
/** Two beats closer than this are a lub-dub (s). */
const DUB = 0.3;
/** How long a heart squeeze shows (s): two frames, so a lub-dub reads as two. */
const SQUEEZE = 2 / 12;
/** How long the sated trellis takes to fracture, fold and fade after the last wound (s). */
const AFTER = 2;
/** Of the aftermath: fractured and weeping until SATED, folded into the sand until FOLDED; the stains fade over the rest. */
const SATED = 0.5;
const FOLDED = 1.35;
/** The stain shows this long after the trellis starts folding (s), and fades over the last ROT_OUT s. */
const ROT_IN = 0.2;
const ROT_OUT = 0.8;
/** Lead of a clot's surge under the sand from her feet to the near stem, before it enters (s). */
const SURGE = 0.3;
/** Of the warning (progress k 0 .. 1): the trellis tears up from TEAR to TEAR + 0.3. */
const TEAR = 0.1;

// ── The shot's numbers (q) ──
const Q_W = 0, Q_NB = 1, Q_X0 = 2, Q_C = 3, Q_V = 4, Q_N = 5, Q_TAU = 6, Q_FL = 9, Q_HX = 14, Q_HY = 15, Q_BX = 16, Q_HD = 17;

const fps = { clot: 14, heart: 12, erupt: 18, bloom: 14, burrow: 16, rot: 8 } as const;
/** Bay frames: 0-2 tearing up, 3 idle, 4 swollen, 5 all lit, 6 sated, 7 folded; roofed only: 8 runner lit, 9 crown lit. */
const F_IDLE = 3, F_SWELL = 4, F_LIT = 5, F_SATED = 6, F_FOLDED = 7, F_LOW = 8, F_HIGH = 9;

interface Net {
  w: number;
  nb: number;
  x0: number;
  c: number;
  v: number;
  taus: number[];
  fl: number[];
}

const net = (s: { q?: number[] }): Net => {
  const q = s.q!;
  const nb = q[Q_NB]!;
  return {
    w: q[Q_W]!, nb, x0: q[Q_X0]!, c: q[Q_C]!, v: q[Q_V]!,
    taus: q.slice(Q_TAU, Q_TAU + q[Q_N]!),
    fl: q.slice(Q_FL, Q_FL + nb + 1),
  };
};

/** Whether bay j has a crown vein over it. */
const crowned = (n: Net, j: number): boolean => j >= 0 && j < n.nb && (j + n.c) % 2 === 0;
/** Stem i's x. */
const stemX = (n: Net, i: number): number => n.x0 + n.w * BAY * i;
/** The sand under the runner at path p. */
const floorAt = (n: Net, p: number): number => {
  const u = Math.max(0, Math.min(n.nb, p / BAY));
  const i = Math.min(n.nb - 1, Math.floor(u));
  return n.fl[i]! + (n.fl[i + 1]! - n.fl[i]!) * (u - i);
};
/** The end of the network along p: every branch ends at a stem top. */
const ends = (n: Net): number => BAY * n.nb + STEM_H;
/** The age at which the last clot has drained out. */
const lastHurt = (n: Net): number => n.taus[n.taus.length - 1]! + (ends(n) + CLOT) / n.v;

type Piece = { kind: 'run' | 'stem' | 'crown'; lo: number; hi: number; i: number };

/** The stretches of network a clot covers at age a (empty before it enters or after it drains). */
function pieces(n: Net, tau: number, a: number): Piece[] {
  const hi = n.v * (a - tau);
  const lo = hi - CLOT;
  if (hi <= 0 || lo >= ends(n)) return [];
  const out: Piece[] = [];
  const cut = (kind: Piece['kind'], i: number, a0: number, a1: number): void => {
    const l = Math.max(lo, a0), h = Math.min(hi, a1);
    if (h > l + 0.01) out.push({ kind, lo: l, hi: h, i });
  };
  cut('run', 0, 0, BAY * n.nb);
  for (let i = 0; i <= n.nb; i++) cut('stem', i, BAY * i, BAY * i + STEM_H);
  for (let j = 0; j < n.nb; j++) if (crowned(n, j)) cut('crown', j, BAY * j + STEM_H, BAY * (j + 1) + STEM_H);
  return out;
}

/** A piece's hurt box. */
function boxOf(n: Net, pc: Piece): Box {
  if (pc.kind === 'stem') {
    const f = n.fl[pc.i]!;
    const z0 = pc.lo - BAY * pc.i, z1 = pc.hi - BAY * pc.i;
    return { x: stemX(n, pc.i) - STEM_HALF, y: f - z1, w: STEM_HALF * 2, h: z1 - z0 };
  }
  const base = pc.kind === 'run' ? 0 : STEM_H;
  const xa = n.x0 + n.w * (pc.lo - base), xb = n.x0 + n.w * (pc.hi - base);
  const x = Math.min(xa, xb), w = Math.abs(xb - xa);
  if (pc.kind === 'run') {
    const f = floorAt(n, (pc.lo + pc.hi) / 2);
    return { x, y: f - RUNNER_H, w, h: RUNNER_H };
  }
  const f = n.fl[pc.i]!;
  return { x, y: f - CROWN_Y - CROWN_HALF, w, h: CROWN_HALF * 2 };
}

/** Where a piece's sprite goes: the middle of the stretch it covers. */
function middleOf(n: Net, pc: Piece): [number, number] {
  const m = (pc.lo + pc.hi) / 2;
  if (pc.kind === 'stem') return [stemX(n, pc.i), n.fl[pc.i]! - (m - BAY * pc.i)];
  if (pc.kind === 'run') return [n.x0 + n.w * m, floorAt(n, m) - 6];
  return [n.x0 + n.w * (m - STEM_H), n.fl[pc.i]! - CROWN_Y];
}

/** Stems whose tops are dead ends (no crown leaves them): their buds burst as a clot arrives. */
const deadEnds = (n: Net): number[] => {
  const out: number[] = [];
  for (let i = 0; i <= n.nb; i++) if (!crowned(n, i)) out.push(i);
  return out;
};

/** Whether beat i is the dub of a lub-dub. */
const isDub = (taus: readonly number[], i: number): boolean => i > 0 && taus[i]! - taus[i - 1]! < DUB;

/**
 * The heart's beats in the trellis's own age: the count-in, then the real ones. A beat is counted in exactly when its
 * shot hears its 'more' at -COUNT_LEAD, that is when the shot already stands then (its whole wait is longer than that).
 */
function heartBeats(n: Net, wait: number): { at: number; dub: boolean; count: boolean }[] {
  const out: { at: number; dub: boolean; count: boolean }[] = [];
  n.taus.forEach((tau, i) => {
    if (wait + tau > COUNT_LEAD) out.push({ at: tau - COUNT_LEAD, dub: isDub(n.taus, i), count: true });
  });
  n.taus.forEach((tau, i) => out.push({ at: tau, dub: isDub(n.taus, i), count: false }));
  return out;
}

/** The trellis drawn as glyph f of a bay (its near stem's foot at x, y), mirrored to run toward -x. */
const at = (anim: string, f: number, x: number, y: number, w: number, alpha = 1): Glyph => ({ anim, f, x: w < 0 ? x + 1 : x, y, flip: w < 0, alpha });

export const bane: Bane = {
  id: 'bane.marrow',
  kind: 'marrow',
  name: 'Her heart is in it',
  tell: 1.1,
  make: (c) => {
    const w = c.aim === c.x ? c.dir : Math.sign(c.aim - c.x);
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const near = c.x + w * GAP;
    const wall = w > 0 ? c.r - MARGIN : c.l + MARGIN;
    const avail = (wall - near) * w;
    let nb: number;
    let x0: number;
    if (avail >= BAY * MIN_BAYS) {
      nb = Math.max(MIN_BAYS, Math.min(MAX_BAYS, Math.floor(avail / BAY)));
      x0 = c.aim - (w * nb * BAY) / 2;
      // The whole trellis between her front and the wall.
      const lo = w > 0 ? near : wall + BAY * nb;
      const hi = w > 0 ? wall - BAY * nb : near;
      x0 = Math.max(lo, Math.min(hi, x0));
    } else {
      // Pinned against the wall with you between: two bays standing round her, between the walls.
      nb = MIN_BAYS;
      x0 = c.aim - w * BAY;
      const span = BAY * nb;
      const lo = w > 0 ? c.l + MARGIN : c.l + MARGIN + span;
      const hi = w > 0 ? c.r - MARGIN - span : c.r - MARGIN;
      x0 = Math.max(lo, Math.min(hi, x0));
    }
    x0 = Math.round(x0);
    const cr = roll(c.seed, 0) < 0.5 ? 0 : 1;
    const taus = BEATS[rage]!;
    const fl: number[] = [];
    for (let i = 0; i <= MAX_BAYS; i++) fl.push(c.floor(x0 + w * BAY * Math.min(i, nb)));
    const q = [w, nb, x0, cr, SPEED[rage]!, taus.length, taus[0]!, taus[1] ?? 0, taus[2] ?? 0, ...fl, c.x - c.dir * 27, c.y - 46, c.x + w * 24, c.dir];
    const n = net({ q });
    const shots = [part(bane, { x: x0, y: c.floor(x0), life: lastHurt(n) + AFTER, q })];
    // Sound only: each later beat's thud as it strikes, and its count-in thud COUNT_LEAD s before.
    for (const tau of taus.slice(1)) shots.push(part(bane, { x: x0, y: c.floor(x0), wait: tau, life: 0.1, dmg: 0, q: [] }));
    return shots;
  },

  hurt: (s, a) => {
    if (!s.dmg || !s.q?.length) return [];
    const n = net(s);
    const out: Box[] = [];
    for (const tau of n.taus) for (const pc of pieces(n, tau, a)) out.push(boxOf(n, pc));
    return out;
  },

  look: (s, a) => {
    if (!s.q?.length) return [];
    const n = net(s);
    const wait = Math.max(0.01, s.wait);
    const k = a < 0 ? 1 + a / wait : 1;
    const end = lastHurt(n);
    const beats = heartBeats(n, wait);
    const bays: Glyph[] = [];
    const clots: Glyph[] = [];
    const fx: { g: Glyph; born: number }[] = [];
    const w = n.w;

    // ── The clots, live; which bays hold one low (runner, stems) and which high (crown) ──
    const low = new Set<number>();
    const high = new Set<number>();
    if (a >= 0)
      n.taus.forEach((tau, ci) => {
        for (const pc of pieces(n, tau, a)) {
          const [x, y] = middleOf(n, pc);
          const f = frameAt(a, fps.clot) + ci * 2;
          clots.push(pc.kind === 'stem' ? { anim: 'marrow.clotup', f, x: Math.round(x), y: Math.round(y), flip: (ci + pc.i) % 2 === 1 } : at('marrow.clot', f, Math.round(x), Math.round(y), w));
          if (pc.kind === 'run') {
            low.add(Math.min(n.nb - 1, Math.floor(pc.lo / BAY)));
            low.add(Math.min(n.nb - 1, Math.floor((pc.hi - 0.01) / BAY)));
          } else if (pc.kind === 'crown') high.add(pc.i);
          else {
            if (pc.i > 0) low.add(pc.i - 1);
            if (pc.i < n.nb) low.add(pc.i);
          }
        }
      });

    // A count-in beat swells the whole trellis with the heart, so the rhythm is seen where you stand too.
    const counting = beats.some((b) => b.count && a >= b.at && a < b.at + SQUEEZE);

    // ── The trellis, bay by bay (open ones first, so the crowns' elbows lie over the buds) ──
    const order = [...Array(n.nb).keys()].sort((p, q) => Number(crowned(n, p)) - Number(crowned(n, q)));
    for (const j of order) {
      const roof = crowned(n, j);
      const anim = roof ? 'marrow.baycrown' : 'marrow.bay';
      const x = stemX(n, j), y = n.fl[j]!;
      let f = -1;
      let alpha = 1;
      if (a < 0) {
        // Tearing up out of the sand, the bay under the wanderer first; then dark, swelling on every count-in beat.
        const kk = k - 0.03 * Math.abs(j - (n.nb - 1) / 2);
        if (kk >= TEAR) f = Math.min(2, Math.floor((kk - TEAR) / 0.1));
        if (kk >= TEAR + 0.3) f = counting || a > -0.1 ? F_SWELL : F_IDLE;
      } else if (a < end) {
        const lo = low.has(j), hi = high.has(j);
        const idle = frameAt(a, 4) % 2 ? F_SWELL : F_IDLE;
        if (!roof) f = lo ? F_LIT : idle;
        else f = lo && hi ? F_LIT : lo ? F_LOW : hi ? F_HIGH : idle;
      } else if (a < end + SATED) f = F_SATED;
      else if (a < end + FOLDED) {
        f = F_FOLDED;
        alpha = 1 - ramp(a, end + FOLDED - 0.3, end + FOLDED);
      }
      // The stain shows as the trellis folds down over it.
      if (a >= end + SATED + ROT_IN) {
        const e = a - end - SATED - ROT_IN;
        const rf = Math.min(5, frameAt(e, fps.rot));
        bays.push(at('marrow.rot', rf, x, y, w, 1 - ramp(a, end + AFTER - ROT_OUT, end + AFTER)));
      }
      if (f >= 0) bays.push(at(anim, f, x, y, w, alpha));
    }

    // ── The heart over her brood-belly: the count-in, then every beat ──
    const q = s.q;
    if (a < n.taus[n.taus.length - 1]! + 0.25) {
      let hf = 0;
      if (k < TEAR) hf = frameAt(a + wait, 16) % 2 ? 2 : 1;
      for (const b of beats) {
        const d = a - b.at;
        if (d >= 0 && d < SQUEEZE) hf = (b.dub ? [4, 5] : [1, 2])[Math.min(1, Math.floor(d * fps.heart))]!;
      }
      fx.push({ g: { anim: 'marrow.heart', f: hf, x: q[Q_HX]!, y: q[Q_HY]!, flip: q[Q_HD]! < 0 }, born: 1e9 });
    }

    // ── Surges under the sand, bursts at the root, buds blooming at dead ends ──
    n.taus.forEach((tau, ci) => {
      const lead = ci === 0 ? Math.min(SURGE, 0.18 * wait) : SURGE;
      if (a >= tau - lead && a < tau) {
        const u = (a - tau + lead) / lead;
        const bx = q[Q_BX]! + (n.x0 - q[Q_BX]!) * u * u;
        fx.push({ g: at('marrow.burrow', frameAt(a, fps.burrow), Math.round(bx), floorAt(n, 0), w), born: tau - lead });
      }
      if (a >= tau && a < tau + 6 / fps.erupt) fx.push({ g: at('marrow.erupt', frameAt(a - tau, fps.erupt), n.x0, n.fl[0]!, w), born: tau });
      for (const i of deadEnds(n)) {
        const t0 = tau + (BAY * i + STEM_H) / n.v;
        if (a >= t0 && a < t0 + 7 / fps.bloom) fx.push({ g: { anim: 'marrow.bloom', f: frameAt(a - t0, fps.bloom), x: stemX(n, i), y: n.fl[i]! - STEM_H, flip: (i + ci) % 2 === 1 }, born: t0 });
      }
    });

    // At most 16: the trellis and every clot always; then the heart and the newest effects.
    fx.sort((p, q) => q.born - p.born);
    const room = Math.max(0, 16 - bays.length - clots.length);
    return [...bays, ...fx.slice(0, room).map((e) => e.g), ...clots];
  },

  light: (s, a) => {
    if (!s.q?.length) return [];
    const n = net(s);
    const q = s.q;
    const out: [number, number, number, number][] = [];
    const end = lastHurt(n);
    const wait = Math.max(0.01, s.wait);
    if (a < n.taus[n.taus.length - 1]! + 0.25) {
      // The heart: a dull glow, a flash on each lub, a wider and brighter one on each dub.
      let li: [number, number] = [26, 0.45];
      for (const b of heartBeats(n, wait)) if (a >= b.at && a < b.at + SQUEEZE) li = b.dub ? [42, 0.95] : [34, 0.75];
      out.push([q[Q_HX]!, q[Q_HY]!, li[0], li[1]]);
    }
    // The surge under the sand, glowing through its cracks.
    n.taus.forEach((tau, ci) => {
      const lead = ci === 0 ? Math.min(SURGE, 0.18 * wait) : SURGE;
      if (a >= tau - lead && a < tau) {
        const u = (a - tau + lead) / lead;
        out.push([q[Q_BX]! + (n.x0 - q[Q_BX]!) * u * u, floorAt(n, 0) - 4, 16, 0.5]);
      }
    });
    if (a >= 0 && a < end)
      for (const tau of n.taus)
        for (const pc of pieces(n, tau, a)) {
          const [x, y] = middleOf(n, pc);
          out.push([x, y, 26, 0.6]);
        }
    if (a < 0 && 1 + a / wait > TEAR) out.push([stemX(n, n.nb / 2), n.fl[0]! - 24, BAY * n.nb * 0.6, 0.35]);
    return out.slice(0, 8);
  },

  sound: {
    tell: 'squelch',
    strike: 'thud',
    more: [
      // Each later beat's shot counts itself in. The trellis's own count-in falls before its warning unless that is long.
      { at: -COUNT_LEAD, sfx: 'thud' },
      { at: 0.05, sfx: 'squelch' },
    ],
  },

  until: (s) => (s.dmg && s.q?.length ? lastHurt(net(s)) : 0),
};
