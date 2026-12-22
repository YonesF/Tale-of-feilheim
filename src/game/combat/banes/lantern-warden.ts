/**
 * The Ninth King's Lantern's bane (T-165): what his light falls on. It lifts the lamp and lets its light out through the
 * cage: bars of corpse-light lie across the whole floor, a cage-bar's shadow between each two, and all of them sway with
 * the lamp. Where the light falls the sand renders like fat: it blisters, sweats tallow, and greasy pale flames lick up
 * from it, and now and then a hand claws up out of the fat or a face pushes up through it, twitches and chars. Live in
 * the shadows and walk with them as they sway; a stripe can be hopped (24 px high) or dashed across. How far you stand
 * from the Lantern does not matter, and no ledge is needed. Each stripe's shaft leans toward the lamp in the boss's
 * trailing hand, so the fan of light visibly comes from it, and a shadow always lies under it.
 *
 * What hurts is each stripe's burning sand, a box STRIPE_H high and as wide as the stripe, at the stripe's swayed place;
 * the pale beam above it, the soot, the flare at the lamp and the surfacing remains are only to be looked at. The
 * warning draws every stripe as a cold teal ghost exactly where it will burn and already swaying as it will, so the
 * rhythm is read before it bites; in its last SWEAT s the sand inside sweats beads of tallow.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';

// ── Tuning knobs ──
/** Stripe to stripe (px): one light and one shadow. */
const PITCH = 64;
/** A stripe's width (px) by rage: the shadow between two is PITCH minus this (46 / 44 / 42). */
const WIDTH = [18, 20, 22] as const;
/** How far all stripes sway each way (px) by rage. The still core of a shadow is PITCH - WIDTH - 2 x SWAY (18 / 10 / 2). */
const SWAY = [14, 17, 20] as const;
/** One whole sway, there and back (s): peak speed 2 pi SWAY / PERIOD, 44 to 63 px/s, slower than a run (92). */
const PERIOD = 2;
/** How high the burning sand hurts (px over the floor): under a jump (42), under the Colosseum's ledges (32, 64). */
const STRIPE_H = 24;
/** How long the light burns (s): from 0 out to +SWAY at 0.5, back at 1.0, to -0.95 SWAY at 1.6. */
const LIVE = 1.6;
/** What is left after (s): greasy streaks congeal, craze and smoke away; they do not wound. */
const AFTER = 2.1;
/** The most stripes at once (each one hurt box and one sprite). */
const MOST = 10;
/** The lamp in its tell pose, where the flare shows and the lattice is centred: in the trailing hand, LAMP_X px along
 *  its facing from its feet (behind it) and LAMP_Y px up (the warden sheet's tell pose at scale 1.55). */
const LAMP_X = -23;
const LAMP_Y = 38;
/** How high the shafts seem to fall from (px): a shaft's lean toward the lamp is atan(dx / LEAN_D), in steps of 12 deg. */
const LEAN_D = 160;
/** The last part of the warning (s) in which the sand inside the ghosts sweats tallow. */
const SWEAT = 0.3;
/** The ignition (s): the stripes go white-hot for its first two frames. */
const IGNITE = 0.125;
/** How many hands and faces come up in the light and char (fluff), and when the first does (s), then each EVERY later. */
const REMAINS = 5;
const FIRST = 0.18;
const EVERY = 0.28;

// Animation timings and frame layout (scripts/banes/lantern-warden.mjs).
const GHOST_FPS = 5;
/** ghost: per lean 4 frames (2 cold, 2 sweating); burn: per lean 2 ignition + BURN_LOOP. */
const GHOST_PER = 4;
const IGNITE_FPS = 16;
const BURN_FPS = 12;
const BURN_LOOP = 6;
const BURN_PER = 2 + BURN_LOOP;
/** The lamp's flare: 0-2 swelling in the warning, 3 the white hero frame (held two frames), 4-5 dying. */
const FLARE_FPS = 12;
const REMAINS_FPS = 8;
/** remains: per kind 7 frames; played bulge, break through, wet, twitch, wet, twitch, charring, charred, crumbled. */
const REMAINS_PER = 7;
const REMAINS_SEQ = [0, 1, 2, 3, 2, 3, 4, 5, 6] as const;
const STREAK_FPS = 4;
const STREAK_FRAMES = 8;

/** The stripes' sway at age a (px): the same function before the strike as after, so the warning shows the rhythm. */
const swayAt = (dir: number, A: number, a: number): number => dir * A * Math.sin((2 * Math.PI * a) / PERIOD);

/** Which baked lean a stripe at x shows (0, 1, 2: 0, 12, 24 deg toward the lamp) and whether it is mirrored. */
const leanOf = (x: number, lx: number, i: number): { L: number; flip: boolean } => {
  const dx = x - lx;
  const L = Math.min(2, Math.round((Math.atan2(Math.abs(dx), LEAN_D) * 180) / Math.PI / 12));
  // Baked leaning toward -x, for a stripe right of the lamp; mirrored for one left of it.
  return { L, flip: L === 0 ? i % 2 === 1 : dx < 0 };
};

/** q: [dir, A, w, lampX, lampY, n, ...rest centres (n), ...floors (n), ...remains (REMAINS x [x, t, kind])]. */
interface Laid {
  dir: number;
  A: number;
  w: number;
  lx: number;
  ly: number;
  cs: number[];
  fs: number[];
  rem: [x: number, t: number, kind: number][];
}

function laid(s: { q?: number[]; x: number; y: number }): Laid {
  const q = s.q ?? [];
  const n = q[5] ?? 0;
  const cs = q.slice(6, 6 + n);
  const fs = q.slice(6 + n, 6 + 2 * n);
  const rem: [number, number, number][] = [];
  for (let j = 6 + 2 * n; j + 2 < q.length; j += 3) rem.push([q[j]!, q[j + 1]!, q[j + 2]!]);
  return { dir: q[0] ?? 1, A: q[1] ?? 14, w: q[2] ?? 18, lx: q[3] ?? s.x, ly: q[4] ?? s.y - LAMP_Y, cs, fs, rem };
}

export const bane: Bane = {
  id: 'bane.lantern-warden',
  kind: 'lantern-warden',
  name: 'What his light falls on',
  tell: 1.05,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const w = WIDTH[rage]!;
    const A = SWAY[rage]!;
    const lx = c.x + LAMP_X * c.dir;
    // The cage's bars throw a shadow under the lamp; the light lies between, every PITCH, across the whole floor.
    const reach = A + w / 2;
    const k0 = Math.ceil((c.l - reach - lx) / PITCH - 0.5);
    const k1 = Math.floor((c.r + reach - lx) / PITCH - 0.5);
    let ks: number[] = [];
    for (let k = k0; k <= k1; k++) ks.push(k);
    // In a hall wider than ten stripes, the ten nearest the lamp.
    if (ks.length > MOST) ks = ks.sort((a, b) => Math.abs(a + 0.5) - Math.abs(b + 0.5)).slice(0, MOST).sort((a, b) => a - b);
    const cs = ks.map((k) => Math.round((lx + (k + 0.5) * PITCH) * 10) / 10);
    const fs = cs.map((x) => c.floor(Math.max(c.l, Math.min(c.r, x))));
    // What surfaces in the light: in stripes well inside the walls, at their own times.
    const inner = cs.map((x, i) => [x, i] as const).filter(([x]) => x > c.l + 16 && x < c.r - 16);
    const rem: number[] = [];
    for (let j = 0; j < REMAINS && inner.length; j++) {
      const pick = inner[Math.floor(roll(c.seed, 10 + j) * inner.length) % inner.length]!;
      const t = FIRST + j * EVERY + roll(c.seed, 20 + j) * 0.12;
      const x = pick[0] + swayAt(c.dir, A, t) + (roll(c.seed, 30 + j) - 0.5) * 8;
      rem.push(Math.round(x), Math.round(t * 1000) / 1000, roll(c.seed, 40 + j) < 0.5 ? 0 : 1);
    }
    const y = c.floor(Math.max(c.l, Math.min(c.r, lx)));
    return [part(bane, { x: lx, y, life: LIVE + AFTER, dmg: 1, ail: 'burn', q: [c.dir, A, w, Math.round(lx), Math.round(c.y - LAMP_Y), cs.length, ...cs, ...fs, ...rem] })];
  },
  until: () => LIVE,
  hurt: (s, a) => {
    if (a < 0 || a >= LIVE) return [];
    const { dir, A, w, cs, fs } = laid(s);
    const off = swayAt(dir, A, a);
    const out: Box[] = [];
    cs.forEach((c, i) => {
      const x0 = Math.max(s.l, c + off - w / 2);
      const x1 = Math.min(s.r, c + off + w / 2);
      if (x1 - x0 >= 2) out.push({ x: x0, y: fs[i]! - STRIPE_H, w: x1 - x0, h: STRIPE_H });
    });
    return out;
  },
  look: (s, a) => {
    const { dir, A, lx, ly, cs, fs, rem } = laid(s);
    const out: Glyph[] = [];
    const off = swayAt(dir, A, a);
    // A stripe is drawn only if some of it lies between the walls.
    const seen = (x: number): boolean => x > s.l - 10 && x < s.r + 10;
    if (a < 0) {
      // The warning: the ghosts, cold teal on a dark rim, already swaying; brighter as it runs out; in its last SWEAT s the
      // sand in them sweats tallow. The lamp's light swells at the lamp.
      const k = 1 + a / s.wait;
      const hot = a > -SWEAT;
      const g = Math.floor((a + s.wait) * GHOST_FPS);
      // Sweating: the beads well up over the two hot frames, the second for the last half of SWEAT.
      const j = 2 + (a > -SWEAT / 2 ? 1 : 0);
      cs.forEach((c, i) => {
        if (!seen(c + off)) return;
        const { L, flip } = leanOf(c + off, lx, i);
        out.push({ anim: 'lantern-warden.ghost', f: L * GHOST_PER + (hot ? j : (g + i) % 2), x: c + off, y: fs[i]!, flip, alpha: 0.6 + 0.4 * k });
      });
      out.push({ anim: 'lantern-warden.flare', f: Math.min(2, Math.floor(k * 3)), x: lx, y: ly, alpha: 0.7 + 0.3 * k });
      return out;
    }
    if (a < LIVE) {
      // Burning: white-hot for the ignition's two frames, then the boiling loop, each stripe at its own point in it.
      const n = frameAt(a - IGNITE, BURN_FPS);
      cs.forEach((c, i) => {
        if (!seen(c + off)) return;
        const { L, flip } = leanOf(c + off, lx, i);
        const f = a < IGNITE ? Math.min(1, frameAt(a, IGNITE_FPS)) : 2 + ((n + i * 2) % BURN_LOOP);
        out.push({ anim: 'lantern-warden.burn', f: L * BURN_PER + f, x: c + off, y: fs[i]!, flip });
      });
      // The flare: the white hero frame held two frames, then dying.
      if (a < 4 / FLARE_FPS) out.push({ anim: 'lantern-warden.flare', f: 3 + Math.max(0, frameAt(a, FLARE_FPS) - 1), x: lx, y: ly });
    } else {
      // The lamp dims: each stripe leaves a greasy streak exactly where it last burned (it no longer sways), congealing,
      // crazing and smoking away.
      const d = a - LIVE;
      const rest = swayAt(dir, A, LIVE);
      cs.forEach((c, i) => {
        if (seen(c + rest)) out.push({ anim: 'lantern-warden.streak', f: Math.min(STREAK_FRAMES - 1, frameAt(d, STREAK_FPS)), x: c + rest, y: fs[i]!, flip: dir < 0 });
      });
    }
    // What surfaced in the light: a hand or a face comes up, twitches, chars, and its ash sits in the grease.
    for (const [x, at, kind] of rem) {
      if (a < at) continue;
      const e = a - at;
      const alpha = 1 - ramp(a, LIVE + 0.9, LIVE + 1.6);
      if (alpha <= 0) continue;
      const f = REMAINS_SEQ[Math.min(REMAINS_SEQ.length - 1, frameAt(e, REMAINS_FPS))]!;
      out.push({ anim: 'lantern-warden.remains', f: kind * REMAINS_PER + f, x, y: s.y, flip: (x + kind) % 2 === 0, alpha });
    }
    return out;
  },
  light: (s, a) => {
    const { dir, A, lx, ly, cs, fs } = laid(s);
    const off = swayAt(dir, A, a);
    if (a < 0) {
      const k = 1 + a / s.wait;
      return [[lx, ly, 30 + 24 * k, 0.35 + 0.45 * k], ...cs.map((c, i): [number, number, number, number] => [c + off, fs[i]! - 10, 18, 0.12 + 0.2 * k])];
    }
    if (a < LIVE) return [[lx, ly, 46, 0.8 - 0.4 * ramp(a, 0, 0.4)], ...cs.map((c, i): [number, number, number, number] => [c + off, fs[i]! - 12, 30, 0.6])];
    const fade = 1 - ramp(a - LIVE, 0, 1.2);
    const rest = swayAt(dir, A, LIVE);
    return fade > 0 ? cs.map((c, i): [number, number, number, number] => [c + rest, fs[i]! - 4, 16, 0.25 * fade]) : [];
  },
  sound: { tell: 'bellChain', strike: 'hiss', more: [{ at: FIRST + 0.05, sfx: 'squelch' }, { at: LIVE, sfx: 'crumble' }] },
};
