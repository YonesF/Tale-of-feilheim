/**
 * The Briar Maw's bane (T-165): "Leftovers, rolled in thorns". It retches up what it could not digest (hair, bones, a
 * skull, somebody's boots) balled in its own briars, and the ball rolls at you, gathering grit as it goes and swelling
 * from knee-high to taller than you, and where its lane ends it bursts: its briars spring out all at once in a thicket
 * twice as wide as it was. Where you meet it decides how you live: hop it while it is small near the Maw, or dash through
 * it while it is still well short of its end. Backing away only feeds it, and a big one bursts into a bigger thicket; be
 * past that thicket's reach, or be behind the ball, when it goes.
 *
 * Its pictures are scripts/banes/maw.mjs; the Maw's own tell (the mouth gaping, the teeth snapping at its cast) is
 * dreads.ts, and the lump in its throat is drawn over that mouth.
 *
 * Each ball is two shots: the ball itself, and its burst where the lane ends, which wounds for BLAST s in a dome of
 * thorns (BIG or SMALL in reach by how big the ball got) and then is only what it leaves, harmless. Its reach is marked
 * on the sand at the end of the lane from the first moment of the warning.
 */
import type { Box } from '../types.ts';
import { about, frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** Tuning knobs: every number that decides how it plays. */
/** Balls at rage 0; from MORE_AT on, one more follows GAP s after. */
const BALLS = 1;
const MORE_AT = 1;
/** Between two balls leaving the mouth (s). */
const GAP = 0.35;
/** Where a ball lands in front of the Maw: px from its middle, toward you. */
const MOUTH = 26;
/** Rolling speed (px/s), and what each step of rage adds to it. */
const SPEED = 150;
const SPEED_RAGE = 15;
/** The longest it rolls (s) before it bursts by itself. */
const ROLL = 1.5;
/** In a lane too short for that, it rolls slower, so that it still takes this long (s) to reach the wall, but never slower than SLOW px/s. */
const ROLL_LEAST = 0.5;
const SLOW = 70;
/** Its size as it lands (px), what it gathers per px rolled (and per step of rage), and the most it can be. */
const SIZE0 = 12;
const GROW = 0.16;
const GROW_RAGE = 0.02;
const SIZE_MAX = 48;
/** The last part of its warning (s) in which the ball is spat from the mouth onto the sand. */
const SPIT = 0.2;
/** How long its leavings lie steaming after it bursts (s), and the last of that in which they fade; harmless once BLAST is over. */
const LEFT = 4;
const FADE = 1.6;
/** A step in the floor taller than this (px) stops it like a wall. */
const STEP = 6;
/** Its outlines on the sand, how big it will be there: the first this far along the lane (px), then one every HOOP px. */
const HOOP0 = 22;
const HOOP = 40;
/**
 * Taller than this (px) it cannot be hopped from standing: the outlines past it turn from pale to the Maw's pink, and the
 * sprite past it is the first that looks too tall. Its hurt box is a cross (see hurt()), so a standing hop clears up to
 * about 38.5 px at 150 px/s (scratch sim over tests/lib/survive.ts ARC); 36 leaves room for a hop timed less than perfectly.
 */
const HOP = 36;
/** The cross that hurts: each bar this share of its size across, so that together they keep within the lumpy disc. */
const BAR = 0.62;
/** For this long after it lands (s) it is drawn over the wanderer, so the Maw's own wine legs never hide it. */
const FRONT = 0.3;
/** The share of the warning over which the outlines swell up one after another, from the mouth outward. */
const SWELL = 0.3;
/** The last part of the warning (share of it) in which they beat. */
const BEAT = 0.75;
/** Its wet stains: one every STAIN px of the lane. */
const STAIN = 40;
/** Its stains dry a stage a second (fps of maw.stain's three frames): glistening, dulled, crusted. */
const DRY = 1;
/** Its burst (14 fps): the big one's frames (maw.burst) and the small one's (maw.pop). */
const BURST = 8;
const POP = 5;
/** How long its burst wounds (s): the thicket stands for the first three frames of it. */
const BLAST = 0.2;
/**
 * The thicket's reach (px from where it bursts, along the sand and up): BIG if the ball got taller than HOP before it
 * burst, SMALL if not. Its pictures (maw.burst, maw.pop, maw.reach) are drawn for exactly these two.
 */
const BIG = 46;
const SMALL = 28;
/** The dome as two boxes inside the circle of the reach: a core this share of it either side and this tall, a skirt likewise. */
const CORE_W = 0.5;
const CORE_H = 0.86;
const SKIRT_W = 0.9;
const SKIRT_H = 0.43;
/** In the last of the roll (s) its reach on the sand beats faster. */
const DUE = 0.45;

/** The sprites it is drawn with (scripts/banes/maw.mjs), and the frames each turns through in one roll round. */
/** Steps of 6 to 7 px, so that a sprite is never much taller than its box; 36 is HOP, the last that can be hopped. */
const SIZES = [16, 22, 29, 36, 42, 48] as const;
const TURN: Record<(typeof SIZES)[number], number> = { 16: 4, 22: 4, 29: 5, 36: 5, 42: 5, 48: 5 };
/** The outlines' sizes, frame by frame: 12 px, then 6 px more each; the first five (to 36 px, HOP) pale, the rest pink. */
const HOOPS = 7;
const PINK_FROM = 5;

/*
 * A shot's numbers: x where the ball lands, y the floor there, vx its speed with its way, b its growth (px a px), c how
 * far it rolls (px), p which ball it is (0 the first), w and h2 where the Maw stands (its middle, its feet), stay 0 for
 * the ball and 1 for what it leaves.
 */
type Roll = { vx: number; b: number; c: number };
const way = (s: Roll): 1 | -1 => (s.vx < 0 ? -1 : 1);
const speed = (s: Roll): number => Math.abs(s.vx);
/** How big it is once it has rolled d px. */
const sizeAt = (s: Roll, d: number): number => Math.min(SIZE_MAX, SIZE0 + s.b * d);
/** How far it has rolled at age a. */
const rolled = (s: Roll, a: number): number => Math.max(0, Math.min(s.c, speed(s) * a));
/** When it bursts. */
const endOf = (s: Roll): number => s.c / speed(s);
/** How far round it has turned (rad) once it has rolled d px: it grows as it goes, so the turning slows. */
const turned = (s: Roll, d: number): number => {
  const cap = (SIZE_MAX - SIZE0) / s.b;
  const k = Math.min(d, cap);
  return (2 / s.b) * Math.log((SIZE0 + s.b * k) / SIZE0) + (2 * Math.max(0, d - cap)) / SIZE_MAX;
};
/** The sprite it is drawn with: the smallest no smaller than it is. */
const spriteOf = (D: number): (typeof SIZES)[number] => SIZES.find((n) => n >= D - 0.01) ?? 48;
/** Where the Maw's mouth is at that share of its tell (dreads.ts lifts it as it gapes), from its feet. */
const mouthAt = (k: number): number => [-32, -34, -35, -37][Math.min(3, Math.max(0, Math.floor(k * 4)))]!;
/** The outline that shows how big it will be `at` px along its lane: its frame once it has swelled up. */
const hoopOf = (s: Roll, at: number): number => {
  const D = sizeAt(s, at);
  const f = Math.round((D - SIZE0) / 6);
  return D > HOP ? Math.max(PINK_FROM, Math.min(HOOPS - 1, f)) : Math.min(PINK_FROM - 1, f);
};

/** The thicket's reach where it bursts: BIG if it ends up too tall to hop, SMALL if not. */
const reachOf = (s: Roll): number => (sizeAt(s, s.c) > HOP ? BIG : SMALL);
/** Where it hurts as it bursts at (x, floor y), between the walls l and r: a dome of thorns, as two boxes. */
function blastBoxes(x: number, y: number, B: number, l: number, r: number): Box[] {
  const clip = (b: Box): Box => {
    const x0 = Math.max(l, b.x);
    const x1 = Math.min(r, b.x + b.w);
    return { x: x0, y: b.y, w: Math.max(0, x1 - x0), h: b.h };
  };
  return [clip(stand(x, y, 2 * CORE_W * B, CORE_H * B)), clip(stand(x, y, 2 * SKIRT_W * B, SKIRT_H * B))].filter((b) => b.w > 0);
}

/** Its stains along the lane up to d px, `since` s after the ball stopped (0 while it still rolls). */
function stains(s: Roll & { x: number; y: number }, d: number, since: number, alpha: number, out: Glyph[]): void {
  for (let at = STAIN / 2; at < d; at += STAIN) {
    // A stain shows once the ball has rolled off it.
    const age = (d - at - 10) / speed(s) + since;
    if (age >= 0) out.push({ anim: 'maw.stain', f: Math.min(2, frameAt(age, DRY)), x: s.x + way(s) * at, y: s.y, flip: s.vx < 0, alpha });
  }
}

/**
 * Its outlines on the sand ahead of the last ball, a s after the first ball's warning ended (k: the share of that warning
 * gone, while it lasts). One every HOOP px, and always one where it will burst, so that a short lane is marked to its end.
 */
function hoops(s: Parameters<Bane['look']>[0], a: number, k: number, t: number, out: Glyph[]): void {
  // An outline goes once the last ball has rolled over it, so that a second ball has its warning too.
  const n = s.q?.[0] ?? 1;
  const dl = a < 0 ? 0 : rolled(s, a - (n - 1) * GAP);
  const back = sizeAt(s, dl) / 2;
  const ats: number[] = [];
  for (let at = HOOP0; at < s.c - HOOP / 2; at += HOOP) ats.push(at);
  ats.push(s.c);
  for (const at of ats) {
    if (at < dl + back - 2) continue;
    // From the first moment every one shows as a seed with the lane dotted through it; they swell up one after another
    // from the mouth outward, pale first and pink once too tall, then beat as it ends.
    const rise = a < 0 ? ramp(k, (at / Math.max(1, s.c)) * SWELL * 0.7, (at / Math.max(1, s.c)) * SWELL * 0.7 + SWELL * 0.3) : 1;
    const alpha = a >= 0 ? 0.85 : k > BEAT ? 0.7 + 0.3 * Math.abs(Math.sin(t * 14 + at * 0.05)) : rise <= 0 ? 0.55 : 0.6 + 0.4 * k;
    out.push({ anim: 'maw.hoop', f: Math.round(hoopOf(s, at) * rise), x: s.x + way(s) * at, y: s.y, alpha });
  }
}

/** The ball: in the throat, spat out, rolling. */
function ball(s: Parameters<Bane['look']>[0], a: number, t: number): Glyph[] {
  const out: Glyph[] = [];
  const dir = way(s);
  const left = dir < 0;
  const lead = s.p === 0;
  const k = 1 + a / s.wait;
  // ── What lies on the sand: its outlines ahead of it, its stains behind it (the first ball's alone) ──
  if (lead) {
    hoops(s, a, k, t, out);
    if (a >= 0) stains(s, rolled(s, a), 0, 1, out);
  }
  if (a < -SPIT) {
    // ── In the throat: the first ball fills it over the whole warning; a second climbs it once the first is out ──
    const from = lead ? -s.wait : -GAP - SPIT;
    if (a < from) return out;
    const u = (a - from) / Math.max(0.05, -SPIT - from);
    // Near the end it heaves.
    const heave = u > 0.7 ? Math.round(Math.sin(t * 22)) : 0;
    out.push({ anim: 'maw.throat', f: Math.min(3, Math.floor(u * 3.2)), x: s.w, y: s.h2 + (lead ? mouthAt(k) : -26) + heave, flip: left });
    return out;
  }
  if (a < 0) {
    // ── Spat out: it leaves with a pop up and falls onto its spot ──
    const u = (a + SPIT) / SPIT;
    const y0 = s.h2 + (lead ? -37 : -26);
    out.push({ anim: 'maw.spit', f: frameAt(a + SPIT, 20), x: s.w + dir * 6, y: y0, flip: left });
    out.push({ anim: 'maw.ball16', f: Math.floor(u * 3), x: s.w + (s.x - s.w) * u, y: Math.min(s.y, y0 + 8 + (s.y - y0) * u * u - Math.sin(Math.PI * u) * 7), flip: left, front: true });
    return out;
  }
  // ── Rolling ──
  const d = rolled(s, a);
  const S = spriteOf(sizeAt(s, d));
  const x = s.x + dir * d;
  out.push({ anim: `maw.ball${S}`, f: Math.floor((turned(s, d) / (2 * Math.PI)) * TURN[S]), x, y: s.y, flip: left, front: a < FRONT });
  return out;
}

/**
 * Its burst: before it, the reach of its thicket on the sand; then the thicket (which wounds, BLAST s), and what it was
 * made of spilling out, steaming, slowly stilling (which does not).
 */
function leavings(s: Parameters<Bane['look']>[0], a: number, t: number): Glyph[] {
  const out: Glyph[] = [];
  const x = s.x + way(s) * s.c;
  const left = s.vx < 0;
  const big = reachOf(s) === BIG;
  if (a < 0) {
    // ── Its reach on the sand where the lane ends, from the first moment: the last ball's, so it stays until the last burst ──
    if (s.p !== (s.q?.[0] ?? 1) - 1) return out;
    const k = 1 + a / s.wait;
    // It shows at once, firms up over the warning, and beats as the ball comes due, faster the nearer it is.
    const due = ramp(a, -DUE, 0);
    const alpha = a < -endOf(s) ? 0.55 + 0.3 * k : due > 0 ? 0.65 + 0.35 * Math.abs(Math.sin(t * (10 + 26 * due))) : 0.85;
    out.push({ anim: 'maw.reach', f: big ? 1 : 0, x, y: s.y, alpha });
    return out;
  }
  const fade = Math.min(1, (s.life - a) / FADE);
  if (s.p === 0) {
    stains(s, s.c, a, fade, out);
    // The first ball has burst, but one behind it still rolls: its outlines stay until it has passed them.
    if (a < ((s.q?.[0] ?? 1) - 1) * GAP) hoops(s, endOf(s) + a, 1, 0, out);
  }
  if (a > 0.06) out.push({ anim: 'maw.remains', f: Math.floor(a * 5), x, y: s.y, flip: left, alpha: fade * ramp(a, 0.06, 0.3) });
  if (a < (big ? BURST : POP) / 14) out.push({ anim: big ? 'maw.burst' : 'maw.pop', f: frameAt(a, 14), x, y: s.y, flip: left, front: a < BLAST });
  return out;
}

export const bane: Bane = {
  id: 'bane.maw',
  kind: 'maw',
  name: 'Leftovers, rolled in thorns',
  tell: 1,
  make: (c) => {
    const n = BALLS + (c.rage >= MORE_AT ? 1 : 0);
    const dir = c.dir;
    const g = GROW + GROW_RAGE * c.rage;
    const x0 = Math.max(c.l + 8, Math.min(c.r - 8, c.x + dir * MOUTH));
    const fl = c.floor(x0);
    // The lane runs until a wall, or a step in the floor, in front of it.
    let room = 0;
    while (room < 420) {
      const x = x0 + dir * (room + 4);
      if (x <= c.l || x >= c.r || Math.abs(c.floor(x) - fl) > STEP) break;
      room += 4;
    }
    // It bursts as its front touches the end of the lane, or after ROLL s.
    let touch = (room - SIZE0 / 2) / (1 + g / 2);
    if (SIZE0 + g * touch > SIZE_MAX) touch = room - SIZE_MAX / 2;
    const full = SPEED + SPEED_RAGE * c.rage;
    const reach = Math.max(1, Math.min(full * ROLL, touch));
    const v = Math.min(full, Math.max(SLOW, reach / ROLL_LEAST));
    const end = reach / v;
    const same = { x: x0, y: fl, vx: dir * v, b: g, c: reach, w: c.x, h2: c.y, l: c.l, r: c.r };
    return Array.from({ length: n }, (_, k) => [
      part(bane, { ...same, p: k, wait: k * GAP, life: end, dmg: 1, ail: 'mire', q: [n] }),
      part(bane, { ...same, p: k, wait: k * GAP + end, life: LEFT, dmg: 1, ail: 'mire', stay: 1, q: [n] }),
    ]).flat();
  },
  hurt: (s, a): Box[] => {
    if (a < 0) return [];
    // Its burst: the thicket, for BLAST s, kept between the walls.
    if (s.stay) return a < BLAST ? blastBoxes(s.x + way(s) * s.c, s.y, reachOf(s), s.l, s.r) : [];
    if (a >= endOf(s)) return [];
    const d = rolled(s, a);
    const D = sizeAt(s, d);
    const cx = s.x + way(s) * d;
    // A cross, not a square: a tall bar and a wide one, which keep within the round ball to about 2 px. Its bare
    // shoulders, where a hop over the crown passes, do not hurt.
    return [stand(cx, s.y, BAR * D, D), about(cx, s.y - D / 2, D, BAR * D)];
  },
  until: (s) => (s.stay ? BLAST : endOf(s)),
  look: (s, a, t) => (s.stay ? leavings(s, a, t) : ball(s, a, t)),
  light: (s, a) => {
    if (s.stay) return a >= 0 && a < 1.2 ? [[s.x + way(s) * s.c, s.y - 8, 44, 0.7 * (1 - a / 1.2)]] : [];
    if (a < -SPIT) return [[s.w, s.h2 - 34, 26 + 20 * Math.max(0, 1 + a / s.wait), 0.25 + 0.45 * Math.max(0, 1 + a / s.wait)]];
    if (a < 0) return [[s.w, s.h2 - 30, 40, 0.7]];
    const d = rolled(s, a);
    const D = sizeAt(s, d);
    return [[s.x + way(s) * d, s.y - D / 2, 22 + D, 0.55]];
  },
  // It retches; the ball is spat out wet and grinds off over the sand. Where it bursts (what it leaves begins there, so
  // the same cues sound again) it tears open wet and what it held settles in a grinding clatter.
  sound: { tell: 'squelch', strike: 'squelch', more: [{ at: 0.18, sfx: 'crumble' }, { at: 0.7, sfx: 'crumble' }] },
};
