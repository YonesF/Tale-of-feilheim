/**
 * The living title scene's clock (T-110): what the world looks like at scene time t. Pure and deterministic, no DOM.
 *
 * One day lasts DAY seconds and each day brings the next season (autumn → winter → spring → summer), the change
 * blending over about 40 s between midnight and dawn. The cycle opens on an autumn sunset sliding into night, so
 * the first look keeps the brand's red-gold mood; then the stars and the moon come out, the northern lights rise on
 * the eve of winter, snow falls through the small hours and the first dawn breaks over white land.
 *
 * Every value is continuous in t, so the scene can fade anything it draws from them. Variation from year to year
 * comes from seeded value noise over the day count, never from Math.random.
 */
import { HELM, SEASONS, type Env, type SeasonId } from './types.ts';

/** Seconds in one scene day. */
export const DAY = 160;
/** The time of day at t = 0: autumn, a low sun standing behind the Guardian's helm. */
export const START_DAY = 0.706;
/** The time of day around which a new season sets in (it blends over the following BLEND of a day). */
const CHANGE = 0.925;
/** How much of a day a season change takes (0.25 day: about half a minute). */
const BLEND = 0.25;
/**
 * The world repeats after this many days: a whole number of years (4 days each), of the moon's 9.3-day phase cycle
 * and of every noise lattice the weather reads (scales 1.3 … 3 per day), so envAt(t + PERIOD) = envAt(t) once past
 * the first year and the clock can wrap there without a seam (about 83 hours at speed 1).
 */
export const YEAR_DAYS = 1860;
/** Scene seconds in one whole period (see YEAR_DAYS). */
export const PERIOD = YEAR_DAYS * DAY;
/**
 * The day runs slower around dawn and dusk and quicker through noon and midnight, so the golden hours linger. Whole
 * days stay whole, so the world still repeats after PERIOD.
 */
const LINGER = 0.6, SLOWEST = 0.715;
const warp = (d: number): number => d - (LINGER * Math.sin(4 * Math.PI * (d - SLOWEST))) / (4 * Math.PI);
/** The even count of days at which the slowed count reads `d` (the inverse of warp). */
function unwarp(d: number): number {
  let lo = d - 0.2, hi = d + 0.2;
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (warp(m) < d) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** The even count at t = 0, where the slowed day reads START_DAY. */
const START_RAW = unwarp(START_DAY);
/** The scene time at which day n (0 is the opening day) comes to the given time of day. */
export const timeAt = (n: number, day: number): number => (unwarp(n + day) - START_RAW) * DAY;

// ── Small pure helpers, shared by sky.ts and weather.ts ────────────────────────────────────────────────────────

/** A seeded integer hash in 0..1. */
export function hash(n: number, seed = 0): number {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Smooth 1-D value noise in 0..1 with lattice points at the integers; with a period, the lattice repeats after it. */
export function noise(x: number, seed = 0, period = 0): number {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  const a = hash(period ? mod(i, period) : i, seed);
  return a + (hash(period ? mod(i + 1, period) : i + 1, seed) - a) * s;
}

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export function smoothstep(a: number, b: number, v: number): number {
  const x = clamp01((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}
export const mod = (v: number, m: number): number => ((v % m) + m) % m;
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

// ── Time ───────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Keeps scene time finite and small without a seam: non-finite → 0; from PERIOD on it repeats the second period
 * (where the world is periodic, so the wrap is invisible); far in the past it folds into the first period.
 */
export function wrapTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  if (t >= PERIOD) return PERIOD + mod(t - PERIOD, PERIOD);
  if (t < -PERIOD) return mod(t, PERIOD);
  return t;
}

/** Where the cycle starts, in scene seconds: ?titleTime=<s> if given, else 0 (the autumn sunset). */
export function startTime(search: string): number {
  const raw = new URLSearchParams(search).get('titleTime');
  if (raw === null || raw.trim() === '') return 0;
  const v = Number(raw);
  return Number.isFinite(v) ? wrapTime(v) : 0;
}

/** Continuous season position (not wrapped): an integer through most of a day, blending just after each change. */
function seasonRaw(u: number): number {
  const n = Math.floor(u);
  return n + smoothstep(0, 1, (u - n) / BLEND);
}

/** The moon's angle along its path: up (0..π) from day 0.66 to 0.30 next day, down (π..2π) the rest. */
function moonAngle(day: number): number {
  const d = mod(day - 0.66, 1);
  return d < 0.64 ? (Math.PI * d) / 0.64 : Math.PI + (Math.PI * (d - 0.64)) / 0.36;
}

const SEASON_CLOUD: Record<SeasonId, number> = { autumn: 0.42, winter: 0.42, spring: 0.48, summer: 0.2 };
const SEASON_WIND: Record<SeasonId, number> = { autumn: 0.6, winter: 0.45, spring: 0.3, summer: 0.15 };
const SEASON_FOG: Record<SeasonId, number> = { autumn: 0.55, winter: 0.42, spring: 0.45, summer: 0.28 };

function bySeason(w: Readonly<Record<SeasonId, number>>, table: Record<SeasonId, number>): number {
  return w.autumn * table.autumn + w.winter * table.winter + w.spring * table.spring + w.summer * table.summer;
}

const KINDS = ['snow', 'rain', 'petals', 'leaves'] as const;

/** Value noise over the day count D at `scale` lattice points a day, repeating with the world's period. */
const dn = (D: number, scale: number, seed: number): number => noise(D * scale, seed, Math.round(YEAR_DAYS * scale));

export function envAt(time: number): Env {
  const t = wrapTime(time);
  const D = warp(t / DAY + START_RAW);
  const day = mod(D, 1);
  // u counts days from the first change (autumn → winter); y' is the place in the year, 0 = the first winter's start.
  const u = D - CHANGE;
  const season = mod(seasonRaw(u), 4);
  const i0 = Math.floor(season) % 4;
  const f = season - Math.floor(season);
  const weights: Record<SeasonId, number> = { autumn: 0, winter: 0, spring: 0, summer: 0 };
  weights[SEASONS[i0]!] += 1 - f;
  weights[SEASONS[(i0 + 1) % 4]!] += f;
  // y' runs -0.5..3.5 so the winter change (y' = 0) lies well inside one year.
  const yp = mod(u + 0.5, 4) - 0.5;
  const year = Math.floor((u + 0.5) / 4);

  // Sun: up in the west of the picture at day 0.25, over the top at noon, then down to stand behind the Guardian's
  // helm for the golden hour, and on down behind him.
  const th = 2 * Math.PI * (day - 0.25);
  const sunAlt = Math.sin(th);
  const sun = {
    x: HELM.x + 6 - 330 * (1 - smoothstep(0.24, 0.69, day)) + 44 * smoothstep(0.72, 0.86, day),
    y: 262 - (262 - HELM.y) * smoothstep(-0.2, 0.22, sunAlt) - 190 * smoothstep(0.22, 0.95, sunAlt),
    alt: sunAlt,
  };
  // Moon: up behind him from dusk to dawn, standing round his helm through the middle of the night, its phase
  // drifting over the weeks.
  const ph = moonAngle(day);
  const moonAlt = Math.sin(ph);
  const moon = {
    x: HELM.x + 8 - 74 * Math.cos(ph),
    y: 268 - (268 - HELM.y) * smoothstep(-0.1, 0.62, moonAlt) - 12 * moonAlt,
    alt: moonAlt,
    phase: 0.5 + 0.2 * Math.sin((2 * Math.PI * (D - START_DAY)) / 9.3),
  };

  // Long golden hours: the glow is wide around the sun touching the hills.
  const light = smoothstep(-0.28, 0.42, sunAlt);
  const warmth = Math.exp(-(((sunAlt - 0.08) / 0.26) ** 2));
  const night = 1 - smoothstep(0, 0.3, light);
  // The small hours and the morning, when winter snow likes to fall: peaks a little after midnight.
  const smallHours = 0.35 + 0.65 * smoothstep(0.15, 0.8, 0.5 + 0.5 * Math.cos(2 * Math.PI * (day - 0.12)));

  // Snow on the ground builds through the first winter day and melts into spring.
  const snow = smoothstep(0.06, 0.4, yp) * (1 - smoothstep(1.0, 1.4, yp));

  // Falling things, each a continuous amount; the strongest wins (see below).
  // The first winter: snow through the small hours, easing off at dawn so the sun comes up over white land.
  const noiseSnow = smoothstep(0.4, 0.7, dn(D, 1.6, 11));
  const snowGate = year === 0
    ? Math.max(smoothstep(0.02, 0.18, yp) * (1 - smoothstep(0.3, 0.44, yp)), noiseSnow * smoothstep(0.62, 0.95, yp))
    : noiseSnow;
  const snowAmt = weights.winter * snowGate * smallHours;
  const rainGate = smoothstep(0.52, 0.82, dn(D, 1.8, 31));
  const rainAmt = weights.spring * rainGate * 0.75;
  const petalAmt = weights.spring * smoothstep(-0.05, 0.45, sunAlt) * (0.3 + 0.7 * dn(D, 3, 37)) * 0.65 * (1 - rainGate);
  const leafAmt = weights.autumn * (0.45 + 0.55 * dn(D, 2, 41));
  const amounts = [snowAmt, rainAmt, petalAmt, leafAmt];
  let top = 0, second = 0, ki = -1;
  for (let i = 0; i < 4; i++) {
    const a = amounts[i]!;
    if (a > top) { second = top; top = a; ki = i; }
    else if (a > second) second = a;
  }
  // The amount goes to 0 where two kinds cross, so the switch from one kind to the next never pops.
  const amount = top > 0 ? top * smoothstep(0, 0.6, (top - second) / top) : 0;
  const precip: Env['precip'] = amount > 0.001 && ki >= 0 ? { kind: KINDS[ki]!, amount } : { kind: 'none', amount: 0 };

  // The northern lights: always on the eve of the first winter, on some winter-eves after, and on clear winter nights.
  const eve = smoothstep(-0.17, -0.08, yp) * (1 - smoothstep(0.03, 0.13, yp));
  const eveOn = year === 0 ? 1 : smoothstep(0.35, 0.55, hash(mod(year, YEAR_DAYS / 4), 5));
  const dark = 1 - smoothstep(-0.62, -0.06, sunAlt);
  const auroraRaw = dark * Math.max(eve * eveOn, weights.winter * smoothstep(0.38, 0.66, dn(D, 1.4, 23)));

  const storm = Math.max(snowAmt, rainAmt);
  let cloud = clamp01(bySeason(weights, SEASON_CLOUD) + (dn(D, 1.3, 53) - 0.5) * 0.5 - 0.45 * auroraRaw);
  cloud = Math.max(cloud, 0.95 * storm);
  const aurora = auroraRaw * (1 - 0.85 * smoothstep(0.45, 0.78, cloud));

  const wind = Math.max(-1, Math.min(1,
    bySeason(weights, SEASON_WIND) * (0.25 + 0.75 * (dn(D, 1.5, 61) * 2 - 1)) + 0.3 * storm));

  // Mist: settled in the valley at night, thickest at dawn (misty autumn mornings above all), thin by day.
  const dawnDist = mod(day - 0.27 + 0.5, 1) - 0.5;
  const dawnMist = Math.exp(-((dawnDist / 0.07) ** 2)) * (0.3 + 0.25 * weights.autumn + 0.1 * weights.spring);
  const fog = clamp01(bySeason(weights, SEASON_FOG) * (0.6 + 0.4 * night) + dawnMist + 0.15 * rainAmt);

  return { t, day, season, weights, sun, moon, light, warmth, snow, precip, aurora, fog, wind, cloud };
}

/** How fast the cycle runs: ?titleSpeed=<x> (a finite number, held to 0.1..200) if given, else 1. */
export function titleSpeed(search: string): number {
  const raw = new URLSearchParams(search).get('titleSpeed');
  if (raw === null || raw.trim() === '') return 1;
  const v = Number(raw);
  return Number.isFinite(v) ? Math.min(200, Math.max(0.1, v)) : 1;
}
