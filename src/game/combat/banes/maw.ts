/**
 * The Briar Maw's bane (T-165): "Leftovers, rolled in thorns". It retches up what it could not digest (hair, bones, a
 * skull, somebody's boots) balled in its own briars, and the ball rolls at you, gathering grit as it goes and swelling
 * from knee-high to taller than you. Where you meet it decides how you live: hop it while it is small near the Maw, or
 * dash through it once it is not. Backing away only lets it grow.
 *
 * Its pictures are scripts/banes/maw.mjs; the Maw's own tell (the mouth gaping, the teeth snapping at its cast) is
 * dreads.ts, and the lump in its throat is drawn over that mouth.
 */
import type { Box } from '../types.ts';
import { frameAt, part, stand, type Bane, type Glyph } from '../bane.ts';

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
/** Its size as it lands (px), what it gathers per px rolled (and per step of rage), and the most it can be. */
const SIZE0 = 12;
const GROW = 0.16;
const GROW_RAGE = 0.02;
const SIZE_MAX = 48;
/** The last part of its warning (s) in which the ball is spat from the mouth onto the sand. */
const SPIT = 0.2;
/** How long its leavings lie steaming after it bursts (s); harmless. */
const LEFT = 2.5;
/** A step in the floor taller than this (px) stops it like a wall. */
const STEP = 6;
/** Its growth marks on the sand: the first this far along the lane (px), then one every TICK px. */
const TICK0 = 22;
const TICK = 32;
/** Taller than this (px) it cannot be hopped from standing: the marks past it turn from pale to red. */
const HOP = 34;
/** Its wet stains: one every STAIN px of the lane. */
const STAIN = 40;
/** The last part of the warning (share of it) in which its marks beat. */
const BEAT = 0.75;

/** The sprites it is drawn with (scripts/banes/maw.mjs), and the frames each turns through in one roll round. */
const SIZES = [16, 24, 32, 40, 48] as const;
const TURN: Record<(typeof SIZES)[number], number> = { 16: 4, 24: 6, 32: 6, 40: 8, 48: 8 };
/** The tick marks' heights, frame by frame: pale ones first, red ones after. */
const TICKS = [12, 18, 24, 30, 36, 42, 48] as const;

/*
 * A ball's numbers: x where it lands, y the floor there, vx its speed with its way, b its growth (px a px), c how far it
 * rolls (px), p which ball it is (0 the first), w and h where the Maw stands (its middle, its feet). q: [balls, life].
 */
const way = (s: { vx: number }): 1 | -1 => (s.vx < 0 ? -1 : 1);
const speed = (s: { vx: number }): number => Math.abs(s.vx);
/** How big it is once it has rolled d px. */
const sizeAt = (s: { b: number }, d: number): number => Math.min(SIZE_MAX, SIZE0 + s.b * d);
/** How far it has rolled at age a. */
const rolled = (s: { vx: number; c: number }, a: number): number => Math.max(0, Math.min(s.c, speed(s) * a));
/** When it stops wounding: as it bursts. */
const endOf = (s: { vx: number; c: number }): number => s.c / speed(s);
/** How far round it has turned (rad) once it has rolled d px: it grows as it goes, so the turning slows. */
const turned = (s: { b: number }, d: number): number => {
  const cap = (SIZE_MAX - SIZE0) / s.b;
  const k = Math.min(d, cap);
  return (2 / s.b) * Math.log((SIZE0 + s.b * k) / SIZE0) + (2 * Math.max(0, d - cap)) / SIZE_MAX;
};
/** The sprite it is drawn with: the smallest no smaller than it is. */
const spriteOf = (D: number): (typeof SIZES)[number] => SIZES.find((n) => n >= D - 0.01) ?? 48;
/** Where the Maw's mouth is at that frame of its tell (dreads.ts lifts it as it gapes), from its feet. */
const mouthAt = (k: number): number => [-32, -34, -35, -37][Math.min(3, Math.max(0, Math.floor(k * 4)))]!;

export const bane: Bane = {
  id: 'bane.maw',
  kind: 'maw',
  name: 'Leftovers, rolled in thorns',
  tell: 1,
  make: (c) => {
    const n = BALLS + (c.rage >= MORE_AT ? 1 : 0);
    const dir = c.dir;
    const v = SPEED + SPEED_RAGE * c.rage;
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
    const reach = Math.max(0, Math.min(v * ROLL, touch));
    const life = reach / v + LEFT;
    return Array.from({ length: n }, (_, k) =>
      part(bane, { x: x0, y: fl, vx: dir * v, b: g, c: reach, p: k, w: c.x, h2: c.y, wait: k * GAP, life, dmg: 1, ail: 'mire', q: [n, life] }),
    );
  },
  hurt: (s, a): Box[] => {
    if (a < 0 || a >= endOf(s)) return [];
    const d = rolled(s, a);
    const D = sizeAt(s, d);
    return [stand(s.x + way(s) * d, s.y, D, D)];
  },
  until: (s) => endOf(s),
  look: (s, a, t): Glyph[] => {
    const out: Glyph[] = [];
    const dir = way(s);
    const left = dir < 0;
    const end = endOf(s);
    const lead = s.p === 0;
    const k = 1 + a / s.wait;
    // ── What lies on the sand: its growth marks ahead of it, its stains behind it (the first ball's alone) ──
    if (lead) {
      const d = a < 0 ? 0 : rolled(s, a);
      const back = sizeAt(s, d) / 2;
      for (let at = TICK0; at <= s.c + 1e-6; at += TICK) {
        if (a >= end || at < d + back - 2) continue;
        // They rise from the mouth outward through the first half of the warning, then beat as it ends.
        const rise = a < 0 ? Math.max(0, Math.min(1, (k - (at / Math.max(1, s.c)) * 0.45) / 0.18)) : 1;
        if (rise <= 0) continue;
        const H = sizeAt(s, at) * (0.35 + 0.65 * rise);
        const red = sizeAt(s, at) > HOP;
        const f = red ? Math.max(4, Math.round((H - 12) / 6)) : Math.min(3, Math.round((H - 12) / 6));
        const beat = a < 0 && k > BEAT ? 0.72 + 0.28 * Math.abs(Math.sin(t * 14 + at * 0.05)) : a < 0 ? 0.55 + 0.4 * k : 0.85;
        out.push({ anim: 'maw.tick', f: Math.max(0, Math.min(TICKS.length - 1, red ? f : f)), x: s.x + dir * at, y: s.y, alpha: beat * Math.min(1, rise * 2) });
      }
      if (a >= 0) {
        const fade = Math.min(1, (s.life - a) / 1.2);
        for (let at = STAIN / 2; at < d; at += STAIN) {
          // A stain shows once the ball has rolled off it.
          const since = (d - at - 10) / speed(s);
          if (since < 0) continue;
          const age = a >= end ? a - end + Math.max(0, (s.c - at - 10) / speed(s)) : since;
          out.push({ anim: 'maw.stain', f: frameAt(age, 1.3), x: s.x + dir * at, y: s.y, flip: left, alpha: fade });
        }
      }
    }
    // ── In the throat, then spat out ──
    if (a < -SPIT) {
      // The first ball fills the Maw's throat over its whole warning; a second climbs it once the first is out.
      const from = lead ? -s.wait : -GAP - SPIT;
      if (a < from) return out;
      const u = (a - from) / Math.max(0.05, -SPIT - from);
      const y = s.h2 + (lead ? mouthAt(k) : -26);
      // Near the end it heaves, the lump shoved up and back.
      const heave = u > 0.7 ? Math.round(Math.sin(t * 22) * 1) : 0;
      out.push({ anim: 'maw.throat', f: Math.min(3, Math.floor(u * 3.2)) + (u > 0.85 && Math.sin(t * 30) > 0 ? 0 : 0), x: s.w, y: y + heave, flip: left });
      return out;
    }
    if (a < 0) {
      const u = (a + SPIT) / SPIT;
      const y0 = s.h2 + (lead ? -37 : -26);
      // It leaves with a pop up and falls onto its spot.
      const x = s.w + (s.x - s.w) * u;
      const y = y0 + (s.y - y0) * u * u - Math.sin(Math.PI * u) * 7 + 8 * (1 - u) * 0;
      out.push({ anim: 'maw.spit', f: frameAt(a + SPIT, 20), x: s.w + dir * 6, y: y0, flip: left });
      out.push({ anim: 'maw.ball16', f: Math.floor(u * 3), x, y: Math.min(s.y, y + 8), flip: left });
      return out;
    }
    if (a < end) {
      // ── Rolling ──
      const d = rolled(s, a);
      const D = sizeAt(s, d);
      const S = spriteOf(D);
      const x = s.x + dir * d;
      out.push({ anim: 'maw.sheen', f: Math.floor(t * 8), x, y: s.y, flip: left });
      out.push({ anim: `maw.ball${S}`, f: Math.floor((turned(s, d) / (2 * Math.PI)) * TURN[S]), x, y: s.y, flip: left });
      return out;
    }
    // ── Burst: what it was made of spills out, steaming, and slowly stills ──
    const x = s.x + dir * s.c;
    const since = a - end;
    const fade = Math.min(1, (s.life - a) / 1);
    if (since > 0.12) out.push({ anim: 'maw.remains', f: Math.floor(since * 5), x, y: s.y, flip: left, alpha: fade });
    if (since < 0.4) out.push({ anim: 'maw.burst', f: frameAt(since, 15), x, y: s.y, flip: left });
    return out;
  },
  light: (s, a) => {
    if (a < -SPIT) return [[s.w, s.h2 - 34, 26 + 20 * Math.max(0, 1 + a / s.wait), 0.25 + 0.45 * Math.max(0, 1 + a / s.wait)]];
    if (a < 0) return [[s.w, s.h2 - 30, 40, 0.7]];
    const end = endOf(s);
    if (a < end) {
      const d = rolled(s, a);
      const D = sizeAt(s, d);
      return [[s.x + way(s) * d, s.y - D / 2, 22 + D, 0.55]];
    }
    const since = a - end;
    return since < 1.2 ? [[s.x + way(s) * s.c, s.y - 8, 40, 0.6 * (1 - since / 1.2)]] : [];
  },
  sound: { tell: 'squelch', strike: 'crumble' },
};
