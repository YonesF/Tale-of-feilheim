/**
 * The Moor King's bane (T-165): "They played this as boys". His drowned soldiers haul themselves up out of the peat and
 * play leapfrog at you the way they did before the moor took them: a column of crouched backs, and the rearmost plants
 * his hands on the next rotten back, goes over the lot as a see-through smear of bog water and gut, and slaps down solid
 * one mark beyond the front, where he folds and offers his own back. Only the lit marks ever hurt (a back where a soldier
 * crouches, the full height of a body where one comes down); the sand between them never does. Stand in a gap and let
 * the column go over you, keep ahead of it, or hop a back into the clear sand behind.
 *
 * Its pictures are scripts/banes/moorking.mjs: the peat pit and hollow landing silhouette over every mark (lit in the
 * vault's own order during the warning, the next to land white-hot), the lit crouch outline under every starting back
 * (it hurts from age 0, so it is lit from the warning's first frame), the soldiers dragging up out of their pits and
 * sinking back, the crouched back (with its flinch as hands land on it), the vaulter in flight, the slap of the landing,
 * the handprints and knee-pits left in each vacated pit, and the rusted helmet an eel slides out of on the last mark.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** Tuning knobs: every number that decides how it plays. */
/** The column's first mark stands this far in front of the King's feet (px). */
const GAP = 18;
/** Between two marks (px): STRIDE by default, else bent between LEAST_S and MOST_S so that a mark falls on the aim. */
const STRIDE = 38;
const LEAST_S = 34;
const MOST_S = 42;
/** Soldiers crouched in the column at the start, and vaults made, by rage (0, 1, 2). */
const BACKS = [3, 3, 4];
const VAULTS = [4, 5, 5];
/** No mark nearer a wall than this (px, centre); the column stops at the first that would be. */
const EDGE = 10;
/** The first vault leaves at this age (s), and the next each BEAT later; each flies FLIGHT s. */
const FIRST = 0.1;
const BEAT = 0.5;
const FLIGHT = 0.42;
/** A back hurts this wide and high (px): a crouched soldier. */
const BACK_W = 14;
const BACK_H = 13;
/** A landing hurts this wide and high (px), from SLAM_PRE s before the feet touch to SLAM_POST s after. */
const SLAM_W = 16;
const SLAM_H = 24;
const SLAM_PRE = 0.08;
const SLAM_POST = 0.1;
/** A landed soldier's back hurts from this long after he lands (s): the slam covers him until then. */
const SETTLE = 0.1;
/** After the last landing the backs stay this long (s), then stop hurting and sink (SINK s). */
const HOLD = 0.3;
const SINK = 0.3;
/**
 * With room for fewer vaults than this toward the wanderer (a wall close beyond him), the column starts that many strides
 * further back, behind the King's feet, so at least SHORT soldiers vault over him toward the wall and the wanderer.
 */
const SHORT = 3;
/** Without a single vault (pinned at a wall), the backs stop at this age (s). */
const LONE = 0.6;
/** The wet pits dry away this long after the backs stop (s). */
const DRY = 2.1;
/** The flight: highest over the floor (px) for a three-back column, and this much more for each back beyond; it leaves a back this high, and is this high SLAM_PRE before landing. */
const PEAK = 40;
const PEAK_MORE = 5;
const PUSH_H = 11;
const DROP_H = 8;
/** The warning in shares of it (k: 0 as it begins, 1 as it strikes): the pits darken until DARK, the starting soldiers rise from DARK to RISEN, the landing marks light one by one in the vaults' order from DARK to ALL_LIT (each flashing white as it lights), and from ALL_LIT all hold lit, the first white-hot. */
const DARK = 0.15;
const RISEN = 0.6;
const ALL_LIT = 0.75;

/** Animation rates (frames a second) and frame counts (scripts/banes/moorking.mjs). */
const MARK_FPS = 8;
const RISE_N = 6;
const BACK_FPS = 8;
const VAULT_N = 8;
const SLAM_FPS = 16;
const SLAM_N = 8;
/** The slam's first frame (the pit heaving up to meet him) shows this long before the feet touch (s). */
const SLAM_LEAD = 0.06;
const REMAINS_N = 8;
const PRINTS_N = 4;
/** One vacated pit in this many keeps a drowned hand clawing up out of it; the others only prints. */
const HAND_EVERY = 2;
const HELMET_FPS = 5;
const HELMET_N = 8;
/** The vaulter is drawn see-through at this alpha in flight (harmless), solid on push-off and from the tuck to land. */
const GHOST = 0.5;
/** The frog-rise alpha as the warning begins (the soldier's hand and helmet breaking the peat over a back's mark). */
const RISE_A = 0.6;
/** A lit back glows this wide (px) and strong, and so does every starting back's mark in the warning. */
const BACK_GLOW: [number, number] = [16, 0.45];
/** A vacated pit gives off a dying green glow this wide (px) and strong, gone over PIT_FADE s. */
const PIT_GLOW: [number, number] = [12, 0.3];
const PIT_FADE = 0.8;
/** Landing sounds the column itself carries (its first LANDS vaults); every later vault gets a sound-only shot. */
const LANDS = 3;
/** The squelch follows the thud of a landing by this much (s). */
const SLAP = 0.06;
/** The flinch of a back as the vaulter's hands land on it (s). */
const FLINCH = 0.14;

/** q: [w, S, N backs, V vaults kept, marks kept, T_end, then the floor at each mark]. */
const Q_HEAD = 6;

interface Column {
  w: number;
  s: number;
  n: number;
  v: number;
  m: number;
  end: number;
  x0: number;
}

const col = (sh: { x: number; q?: number[] }): Column => {
  const q = sh.q ?? [];
  return { w: q[0] ?? 1, s: q[1] ?? STRIDE, n: q[2] ?? 0, v: q[3] ?? 0, m: q[4] ?? 0, end: q[5] ?? LONE, x0: sh.x };
};
const markX = (c: Column, m: number): number => c.x0 + c.w * c.s * m;
const launchOf = (j: number): number => FIRST + BEAT * j;
const landOf = (j: number): number => launchOf(j) + FLIGHT;
/** When the soldier on mark m first crouches there (age; the starting ones before 0), and when he leaves it. */
const arrive = (c: Column, m: number): number => (m < c.n ? -Infinity : landOf(m - c.n));
const leave = (c: Column, m: number): number => (m < c.v ? launchOf(m) : c.end);

/** Where vault j's body is at its flight age u (0 to FLIGHT): [x, height of its feet over the floor, the floor under it]. */
const flight = (c: Column, j: number, u: number, floorOf: (m: number) => number): [number, number, number] => {
  const a = markX(c, j), b = markX(c, c.n + j), glide = FLIGHT - SLAM_PRE;
  const peak = PEAK + PEAK_MORE * (c.n - 3);
  if (u < glide) {
    const k = u / glide, e = k * k * (3 - 2 * k);
    const h = PUSH_H * (1 - k) + DROP_H * k + Math.sin(Math.PI * k) * (peak - (PUSH_H + DROP_H) / 2);
    const fl = floorOf(j) + (floorOf(c.n + j) - floorOf(j)) * e;
    return [a + (b - a) * e, Math.max(DROP_H * k, h), fl];
  }
  return [b, DROP_H * (1 - (u - glide) / SLAM_PRE), floorOf(c.n + j)];
};

export const bane: Bane = {
  id: 'bane.moorking',
  kind: 'moorking',
  name: 'They played this as boys',
  tell: 1,
  make: (c) => {
    const lo = c.l + EDGE, hi = c.r - EDGE, inside = (x: number): boolean => x >= lo && x <= hi;
    const r = Math.min(2, Math.max(0, Math.round(c.rage)));
    const n = BACKS[r]!, most = n + VAULTS[r]!;
    /** The column from x0 heading w: its stride (a mark on or near the aim) and how many marks fit before a wall. */
    const lay = (x0: number, w: number): [number, number] => {
      const d = Math.abs(c.aim - x0), k = Math.round(d / STRIDE);
      const s = k >= 1 ? Math.max(LEAST_S, Math.min(MOST_S, d / k)) : STRIDE;
      return [s, count(x0, w, s)];
    };
    /** How many marks from x0 heading w, s apart, fit before a wall. */
    const count = (x0: number, w: number, s: number): number => {
      let m = 0;
      while (m < most && inside(x0 + w * s * m)) m++;
      return m;
    };
    // From in front of the King toward the wanderer, always. With too little room before a wall for SHORT vaults, the
    // column starts whole strides further back (the marks stay where they were, on the aim), its first backs crouching
    // at or behind the King's own feet, so the vaults go over him toward the wanderer and the wall.
    const w = Math.abs(c.aim - c.x) < 8 ? c.dir : Math.sign(c.aim - c.x);
    let x0 = Math.round(c.x + w * GAP);
    const s = lay(x0, w)[0];
    let m = count(x0, w, s);
    if (m - n < SHORT) {
      x0 = Math.max(Math.ceil(lo), Math.min(Math.floor(hi), Math.round(x0 - w * s * (SHORT - (m - n)))));
      m = count(x0, w, s);
    }
    const nb = Math.min(n, m), v = Math.max(0, m - n);
    const end = v ? landOf(v - 1) + HOLD : LONE;
    const floors: number[] = [];
    for (let i = 0; i < m; i++) floors.push(c.floor(x0 + w * s * i));
    const shots = [part(bane, { x: x0, y: c.floor(x0), life: end + DRY, dmg: 1, ail: 'mire', sw: SLAM_W, sh: SLAM_H, q: [w, s, nb, v, m, end, ...floors] })];
    // Sound only: every vault past the column's own LANDS gets a shot a whole number of beats later, so the column's
    // first landing cues (thud, squelch) play again at its landing, and its strike (the rattle of mail) as hands reach
    // for the back it goes over. None hurts, none is seen.
    for (let j = LANDS; j < v; j++) shots.push(part(bane, { x: x0, y: c.floor(x0), wait: BEAT * j, life: landOf(0) + SLAP + 0.05, dmg: 0, q: [] }));
    return shots;
  },
  hurt: (sh, a) => {
    const c = col(sh), q = sh.q ?? [], out: Box[] = [];
    if (!sh.dmg || a >= c.end) return out;
    for (let m = 0; m < c.m; m++) {
      const x = markX(c, m), fl = q[Q_HEAD + m]!;
      const from = m < c.n ? 0 : arrive(c, m) + SETTLE;
      if (a >= from && a < leave(c, m)) out.push(stand(x, fl, BACK_W, BACK_H));
      if (m >= c.n) {
        const at = landOf(m - c.n);
        if (a >= at - SLAM_PRE && a < at + SLAM_POST) out.push(stand(x, fl, SLAM_W, SLAM_H));
      }
    }
    return out;
  },
  look: (sh, a, t) => {
    const c = col(sh), q = sh.q ?? [], g: Glyph[] = [], flip = c.w < 0;
    const floorOf = (m: number): number => q[Q_HEAD + Math.max(0, Math.min(c.m - 1, m))]!;
    const k = a < 0 ? 1 + a / sh.wait : 1;
    const fade = 1 - ramp(a, sh.life - 0.5, sh.life);
    const pulse = Math.floor(t * MARK_FPS) % 2;
    const fast = Math.floor(t * MARK_FPS * 2) % 2;
    /** A lit mark only lets its peat water run (frames 2 and 3 are equally bright); the next to land pulses white. */
    const slow = Math.floor(t * MARK_FPS * 0.5) % 2;
    // The next landing mark to be landed on burns white.
    let next = -1;
    for (let j = 0; j < c.v; j++)
      if (a < landOf(j)) {
        next = c.n + j;
        break;
      }
    for (let m = 0; m < c.m; m++) {
      const x = markX(c, m), fl = floorOf(m), lv = leave(c, m);
      if (m < c.n) {
        // A starting back hurts from age 0: its own lit mark (pit, crouch outline, its height) from the first frame of the
        // warning until he leaves it.
        if (a < lv) g.push({ anim: 'moorking.frog-backmark', f: frameAt(Math.max(0, t), MARK_FPS) + m, x, y: fl, flip });
        // A starting soldier: rises out of his pit during the warning, then crouches and offers his back.
        if (a < 0 && k < RISEN) {
          const f = k < DARK ? 0 : Math.min(RISE_N - 1, Math.floor(ramp(k, DARK, RISEN) * RISE_N));
          g.push({ anim: 'moorking.frog-rise', f, x, y: fl, flip, alpha: k < DARK ? RISE_A : RISE_A + 0.2 * ramp(k, DARK, RISEN) });
          continue;
        }
      } else if (a < arrive(c, m)) {
        // A landing mark, waiting for its soldier: lit one by one in the vaults' order during the warning (each flashing
        // white as it lights, then holding lit), the next to land white-hot.
        const i = m - c.n;
        let f = 2 + slow;
        let al = 1;
        if (a < 0) {
          al = k < DARK ? 0.4 + 0.6 * ramp(k, 0, DARK) : 1;
          const per = (ALL_LIT - DARK) / Math.max(1, c.v), at = DARK + per * i;
          if (k >= ALL_LIT) f = m === next ? 4 + fast : 2 + slow;
          else if (k >= DARK) f = k < at ? pulse : k < at + per ? 4 + fast : 2 + slow;
          else f = 0;
        } else if (m === next) f = 4 + fast;
        g.push({ anim: 'moorking.frog-mark', f, x, y: fl, flip, alpha: al });
        continue;
      }
      // Just landed: he stands up straight in his splash (the vaulter's glyph) before he folds.
      if (m >= c.n && a < arrive(c, m) + SLAM_POST) continue;
      if (a < lv) {
        // Crouched and offering his back; he flinches as hands land on it.
        const struck = m >= 1 && m - 1 < c.v && a >= launchOf(m - 1) && a < launchOf(m - 1) + FLINCH;
        const f = struck ? 5 : (frameAt(Math.max(0, t), BACK_FPS) + m * 2) % 5;
        g.push({ anim: 'moorking.frog-back', f, x, y: fl, flip, alpha: a < 0 ? 0.8 + 0.2 * ramp(k, RISEN, 1) : 1 });
        continue;
      }
      if (lv === c.end && a < c.end + SINK) {
        // The last backs sink into their pits, spent.
        const u = (a - c.end) / SINK;
        g.push({ anim: 'moorking.frog-rise', f: Math.max(0, RISE_N - 1 - Math.floor(u * RISE_N)), x, y: fl, flip, alpha: 0.5 * (1 - u) + 0.1 });
      }
      // The pit he left: handprints and knee-pits in wet peat (in one pit of HAND_EVERY a drowned hand still claws up out
      // of it), then drying away.
      const since = a - lv, wet = a < c.end + SINK, dry = ramp(a, c.end + SINK, sh.life - 0.3);
      const fl2 = m % 2 ? !flip : flip;
      if (m % HAND_EVERY === 1) {
        const f = wet ? (since < 0.1 ? 0 : 1 + ((frameAt(Math.max(0, t), 4) + m) % 3)) : Math.min(REMAINS_N - 1, 4 + Math.floor(dry * 4));
        g.push({ anim: 'moorking.frog-remains', f, x, y: fl, flip: fl2, alpha: fade });
      } else {
        const f = wet ? (frameAt(Math.max(0, t), 4) + m) % 2 : Math.min(PRINTS_N - 1, 2 + Math.floor(dry * 2));
        g.push({ anim: 'moorking.frog-prints', f, x, y: fl, flip: fl2, alpha: fade });
      }
    }
    // The vaulter and his landing.
    for (let j = 0; j < c.v; j++) {
      const u = a - launchOf(j);
      if (u >= 0 && u < FLIGHT + SLAM_POST) {
        const [x, h, fl] = u < FLIGHT ? flight(c, j, u, floorOf) : [markX(c, c.n + j), 0, floorOf(c.n + j)];
        const f = u >= FLIGHT - SLAM_PRE ? VAULT_N - 1 : u >= FLIGHT - 0.15 ? VAULT_N - 2 : u < 0.05 ? 0 : 1 + Math.min(4, Math.floor(((u - 0.05) / (FLIGHT - 0.2)) * 5));
        // In flight (harmless) a pale ghost of bog water; solid on the push-off and from the tuck to land.
        g.push({ anim: 'moorking.frog-vault', f, x, y: fl - h, flip, alpha: f >= 1 && f <= 5 ? GHOST : 1 });
      }
      const sa = a - (landOf(j) - SLAM_LEAD);
      if (sa >= 0 && sa < SLAM_N / SLAM_FPS) g.push({ anim: 'moorking.frog-slam', f: frameAt(sa, SLAM_FPS), x: markX(c, c.n + j), y: floorOf(c.n + j), flip });
    }
    // A rusted helmet on the last mark, an eel sliding out of it.
    if (c.m && a >= c.end + SINK) {
      const m = c.m - 1;
      g.push({ anim: 'moorking.frog-helmet', f: Math.min(HELMET_N - 1, frameAt(a - c.end - SINK, HELMET_FPS)), x: markX(c, m) + c.w * 3, y: floorOf(m), flip, alpha: fade });
    }
    return g;
  },
  light: (sh, a) => {
    const c = col(sh), q = sh.q ?? [], out: [number, number, number, number][] = [];
    for (let m = 0; m < c.m; m++) {
      const x = markX(c, m), fl = q[Q_HEAD + m]!, lv = leave(c, m);
      // A landing mark waiting for its body.
      if (m >= c.n && a < arrive(c, m)) out.push([x, fl - 10, 22, a < 0 ? 0.3 + 0.3 * (1 + a / sh.wait) : 0.5]);
      // A back that hurts (a starting one from the first frame of the warning).
      else if (a >= arrive(c, m) + SETTLE && a < lv) out.push([x, fl - 6, BACK_GLOW[0], BACK_GLOW[1]]);
      // The pit he left, its glow dying.
      else if (a >= lv && a < lv + PIT_FADE) out.push([x, fl - 4, PIT_GLOW[0], PIT_GLOW[1] * (1 - ramp(a, lv, lv + PIT_FADE))]);
    }
    for (let j = 0; j < c.v; j++) {
      const u = a - landOf(j);
      if (u >= 0 && u < 0.4) out.push([markX(c, c.n + j), q[Q_HEAD + c.n + j]! - 8, 40, 0.9 * (1 - u / 0.4)]);
    }
    return out;
  },
  // His own knell calls the dead up out of the moor; mail rattles as the first hands slap onto a back; each landing is a
  // body slapping into peat (thud, then the wet squelch). The column carries its first LANDS landings; later vaults ring
  // from their sound-only shots (make()).
  sound: {
    tell: 'toll',
    strike: 'rattle',
    more: Array.from({ length: LANDS }, (_, j) => [
      { at: landOf(j), sfx: 'thud' as const },
      { at: landOf(j) + SLAP, sfx: 'squelch' as const },
    ]).flat(),
  },
  until: (sh) => col(sh).end,
};
