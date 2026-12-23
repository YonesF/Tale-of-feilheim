/**
 * The title scene's land (T-110, T-167): a far range, wooded ridges, the Guardian with what has grown on him, the
 * town at the foot of his sword, the cliff where the wanderer stands, and dark firs at the edge.
 *
 * The layers are material maps: the Guardian's is baked (guardian.ts), the others painted once (land-paint.ts), both
 * made ready in a worker. For each light and season they are recoloured (land-light.ts) into offscreen canvases, a
 * few rows per frame within a small time budget; when a new set is ready it fades in over the old one. What the
 * ember lights is a set of its own, added over each layer, so the ember can beat like a heart without any repainting.
 * Per frame only small things move: the ember and the eyes, mist, lamps, smoke, the river's glitter, cloth and sparks.
 */
import type { Env, Frame } from './types.ts';
import { M, MAT_COUNT, type Sheet } from './land-sheet.ts';
import { albedo, buildPalette, lightAt, recolor, recolorMist, type Light, type Palette, type RGB } from './land-light.ts';
import { CLIFF, EMBER, X0, X1, WID, type LandArt, type Mist } from './land-paint.ts';
import { drawWanderer } from './wanderer.ts';
import { drawHearth, drawPennants } from './watch.ts';
import { BAYER4, clamp, h01, noise1, smoothstep } from './land-util.ts';
import { MARGIN, type PlaneName } from './planes.ts';
import { loadLand } from './land-load.ts';
import type { LandMessage } from './land-worker.ts';

/** A thing recoloured per light: its pixels, and two canvases (shown, and the one being made ready). */
interface Target {
  w: number;
  h: number;
  /** Prepare for a new light (build a palette). */
  begin(L: Light): void;
  /** Write rows y0..y1 of `buf`. */
  paint(buf: Uint32Array, y0: number, y1: number): void;
  img: ImageData | null;
  buf: Uint32Array | null;
  cv: [HTMLCanvasElement, HTMLCanvasElement];
  front: number;
}


interface Look { smoke: string; smokeLit: string; ground: string; fly: string; glitter: string; glow: number; summerNight: number; frozen: boolean }

interface State {
  art: LandArt;
  /** `rev` and `version`: what its plane was last painted for. */
  layers: { sheet: Sheet; t: Target; fire: Target | null; rev: string; version: number }[];
  /** `off` is how far it has drifted, `at` where along that it was last painted. */
  mists: { m: Mist & { after: string }; t: Target; off: number; at: number; rev: string }[];
  all: Target[];
  /** The light shown, and the light being made ready. */
  shown: Light | null;
  /** Lights shown so far, and frames drawn. */
  swaps: number;
  n: number;
  job: { L: Light; i: number; row: number } | null;
  fade: number;
  fadeDur: number;
  look: Look;
  glowSprite: HTMLCanvasElement;
  /** The ember's great glow, and the small one of its eyes and sparks. */
  bloom: HTMLCanvasElement;
  lastT: number;
  rate: number;
  /** The scene woke to a light far from the one shown: make the new one a little faster and fade to it sooner. */
  catchUp: boolean;
  /** The land rising out of the placeholder when it first shows: eased 0..1, and its progress 0..1. */
  appear: number;
  appearT: number;
}

let st: State | null = null;
let loading = false;
const listeners = new Set<() => void>();

/**
 * Calls back when the land changes without a new frame asking for it (its maps arrive, its first light is ready),
 * so a still or held frame can be drawn again. Returns a function that stops it.
 */
export function onLandChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const notify = () => { for (const cb of listeners) cb(); };

/** How long the worker may take with the land's maps before the main thread paints them itself, ms. */
const WORKER_TIMEOUT_MS = 4000;

/** Start painting the land's maps: in a worker, or (where workers fail) on the main thread when it is idle. */
function load(): void {
  if (loading || st) return;
  loading = true;
  let settled = false;
  const done = (m: { art: LandArt }) => {
    if (settled) return;
    settled = true;
    st = init(m.art);
    if (STATS) (globalThis as unknown as { __landAt?: number }).__landAt = Math.round(performance.now());
    notify();
  };
  const here = () => {
    if (settled) return;
    const run = () => {
      if (settled) return;
      loadLand().then((art) => done({ art }), (e) => { settled = true; console.warn('Title scene: the land could not be painted.', e); });
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 400 });
    else setTimeout(run, 30);
  };
  try {
    const wk = new Worker(new URL('./land-worker.ts', import.meta.url), { type: 'module' });
    // A worker that never answers (blocked, or its script failed to load silently) gives way to the main thread.
    const late = setTimeout(() => { wk.terminate(); here(); }, WORKER_TIMEOUT_MS);
    wk.onmessage = (e: MessageEvent<LandMessage>) => { clearTimeout(late); wk.terminate(); if (e.data.art) done(e.data as { art: LandArt }); else here(); };
    wk.onerror = (e) => { e.preventDefault(); clearTimeout(late); wk.terminate(); here(); };
  } catch {
    here();
  }
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function sheetTarget(s: Sheet): Target {
  const own: { pal?: Palette; L?: Light } = {};
  return {
    w: s.w, h: s.h, img: null, buf: null, cv: [canvas(s.w, s.h), canvas(s.w, s.h)], front: 0,
    begin(L) { if (own.L !== L) { own.pal = buildPalette(s, L, own.pal); own.L = L; } },
    paint(buf, y0, y1) { recolor(s, own.pal!, buf, y0, y1); },
  };
}

/** The steps of the ember's light on a surface: few, so it falls in bands of solid colour like the rest of the art. */
const FIRE_STEPS = 9;

/** What the ember lights of a sheet: its own colour under firelight, on black, to be added over the sheet. */
function fireTarget(s: Sheet, base: Target): Target {
  const ramp = new Uint32Array(MAT_COUNT * 4 * (FIRE_STEPS + 1));
  let snowT = -1;
  return {
    w: s.w, h: s.h, img: null, buf: null, cv: [canvas(s.w, s.h), canvas(s.w, s.h)], front: 0,
    begin(L) {
      snowT = L.snow > 0.01 ? L.snow * 250 : -1;
      for (let m = 1; m < MAT_COUNT; m++) for (let v = 0; v < 4; v++) {
        const a = albedo(m, v, L.weights);
        for (let k = 1; k <= FIRE_STEPS; k++) {
          const e = (k / FIRE_STEPS) ** 1.25 * 1.75;
          const c = (x: number, f: number, warm: number) => Math.round(clamp((x * 0.85 + 0.12) * e * f + warm * e * e * 0.05) * 255);
          ramp[(m * 4 + v) * (FIRE_STEPS + 1) + k] = ((255 << 24) | (c(a[2], 0.2, 0) << 16) | (c(a[1], 0.5, 0.6) << 8) | c(a[0], 1.05, 1)) >>> 0;
        }
      }
    },
    paint(buf, y0, y1) {
      const drawn = base.buf!;
      for (let y = y0; y < y1; y++) for (let x = 0, i = y * s.w; x < s.w; x++, i++) {
        const e = s.emb[i]!;
        // Leaves that have fallen are gone from the sheet, and take no light.
        if (e < 6 || !drawn[i]) { buf[i] = 0; continue; }
        const k = Math.min(FIRE_STEPS, ((e / 255) * FIRE_STEPS + 0.5 + (BAYER4[(y & 3) * 4 + (x & 3)]! - 0.5) * 0.5) | 0);
        const m = snowT > s.sk[i]! ? M.SNOW : s.mat[i]!;
        buf[i] = k ? ramp[(m * 4 + (s.vr[i]! >> 6)) * (FIRE_STEPS + 1) + k]! : 0;
      }
    },
  };
}

function mistTarget(m: Mist): Target {
  let col: RGB = [0, 0, 0];
  return {
    w: WID, h: m.h, img: null, buf: null, cv: [canvas(WID, m.h), canvas(WID, m.h)], front: 0,
    begin(L) { col = mistColor(L, m.depth); },
    paint(buf, y0, y1) { recolorMist(m.dens, WID, m.h, col, 1, buf, y0, y1); },
  };
}

/** Mist takes the haze's colour, lifted by the key light (moonlit silver, sunset rose). */
export function mistColor(L: Light, depth: number): RGB {
  const k = 0.5 - depth * 0.15;
  return [
    clamp(L.haze[0] * 1.02 + L.key[0] * k + L.amb[0] * 0.3),
    clamp(L.haze[1] * 1.02 + L.key[1] * k + L.amb[1] * 0.3),
    clamp(L.haze[2] * 1.02 + L.key[2] * k + L.amb[2] * 0.3),
  ];
}

/** A round glow in a few dithered steps, so light in the air is pixel art too. */
function glowOf(r: number, inner: RGB, outer: RGB, steps: number, curve: number): HTMLCanvasElement {
  const c = canvas(r * 2, r * 2), g = c.getContext('2d')!, img = g.createImageData(r * 2, r * 2);
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
    if (d >= 1) continue;
    const a = (1 - d) ** curve, q = Math.floor(a * steps + BAYER4[(y & 3) * 4 + (x & 3)]!) / steps;
    const i = (y * r * 2 + x) * 4;
    for (let k = 0; k < 3; k++) img.data[i + k] = (outer[k]! + (inner[k]! - outer[k]!) * a) * 255;
    img.data[i + 3] = q * 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function init(art: LandArt): State {
  const layers = art.sheets.map((sheet) => {
    const t = sheetTarget(sheet);
    return { sheet, t, fire: sheet.emb.some((e) => e > 0) ? fireTarget(sheet, t) : null, rev: '', version: -1 };
  });
  const mists = art.mists.map((m) => ({ m, t: mistTarget(m), off: 0, at: 0, rev: '' }));
  const all = [...layers.flatMap((l) => (l.fire ? [l.t, l.fire] : [l.t])), ...mists.map((m) => m.t)];
  return {
    art, layers, mists, all, swaps: 0, n: 0, shown: null, job: null, fade: 1, fadeDur: 2, look: lookOf(null),
    glowSprite: glowOf(16, [1, 0.78, 0.46], [1, 0.42, 0.16], 9, 1.9), bloom: glowOf(120, [1, 0.66, 0.3], [0.95, 0.26, 0.1], 26, 2.3),
    lastT: NaN, rate: 1, catchUp: false, appear: 1, appearT: 1,
  };
}

const css = (c: RGB, a = 1): string => `rgba(${Math.round(clamp(c[0]) * 255)}, ${Math.round(clamp(c[1]) * 255)}, ${Math.round(clamp(c[2]) * 255)}, ${a})`;

function lookOf(L: Light | null): Look {
  if (!L) return { smoke: '#000', smokeLit: '#000', ground: '#070711', fly: '#000', glitter: '#000', glow: 0, summerNight: 0, frozen: false };
  const sm: RGB = [L.haze[0] * 0.55 + L.amb[0] * 0.35, L.haze[1] * 0.55 + L.amb[1] * 0.35, L.haze[2] * 0.55 + L.amb[2] * 0.35];
  return {
    smoke: css(sm), smokeLit: css([sm[0] + L.key[0] * 0.2, sm[1] + L.key[1] * 0.2, sm[2] + L.key[2] * 0.2]),
    ground: css(L.dark), fly: 'rgb(220, 255, 140)', glitter: css([L.rim[0], L.rim[1], L.rim[2]]),
    glow: L.glow, summerNight: L.weights.summer * clamp(L.glow * 1.4 - 0.2) * (1 - L.snow), frozen: L.snow > 0.55,
  };
}

/** How different two lights look: the largest change of any part. */
export function lightDiff(a: Light, b: Light): number {
  let d = 0;
  for (let i = 0; i < 3; i++) d = Math.max(d, Math.abs(a.amb[i] - b.amb[i]), Math.abs(a.key[i] - b.key[i]) * 0.8, Math.abs(a.haze[i] - b.haze[i]));
  d = Math.max(d, Math.abs(a.kx - b.kx) * 0.3, Math.abs(a.rimK - b.rimK) * 0.5, Math.abs(a.glow - b.glow) * 0.5, Math.abs(a.snow - b.snow) * 0.6,
    Math.abs(a.leaves - b.leaves) * 0.6, Math.abs(a.blossom - b.blossom), Math.abs(a.flowers - b.flowers));
  d = Math.max(d, Math.abs(a.weights.autumn - b.weights.autumn) * 0.3, Math.abs(a.weights.winter - b.weights.winter) * 0.3,
    Math.abs(a.weights.spring - b.weights.spring) * 0.3, Math.abs(a.weights.summer - b.weights.summer) * 0.3);
  return d;
}

/** Work on the light being made ready, until the budget runs out (or to the end when `all`). True when done. */
function work(s: State, budgetMs: number, all: boolean): boolean {
  const job = s.job!;
  const t0 = performance.now();
  while (job.i < s.all.length) {
    const t = s.all[job.i];
    if (job.row === 0) {
      t.begin(job.L);
      if (!t.img) { t.img = new ImageData(t.w, t.h); t.buf = new Uint32Array(t.img.data.buffer); }
    }
    const step = Math.max(2, Math.floor(12000 / t.w));
    while (job.row < t.h) {
      const y1 = Math.min(t.h, job.row + step);
      t.paint(t.buf!, job.row, y1);
      job.row = y1;
      if (!all && performance.now() - t0 > budgetMs) break;
    }
    if (job.row >= t.h) {
      t.cv[1 - t.front].getContext('2d')!.putImageData(t.img!, 0, 0);
      job.i++;
      job.row = 0;
    }
    if (!all && performance.now() - t0 > budgetMs) return job.i >= s.all.length;
  }
  return true;
}

function swap(s: State, L: Light, fadeDur: number): void {
  for (const t of s.all) t.front = 1 - t.front;
  s.shown = L;
  s.swaps++;
  s.look = lookOf(L);
  s.job = null;
  s.fade = fadeDur > 0 ? 0 : 1;
  s.fadeDur = fadeDur;
}

/**
 * Draws a target, cross-fading from its old light to its new one. Solid layers keep the old one whole beneath the new;
 * `soft` (the mist) is translucent, so there the old one fades out as the new fades in, or the two would add up.
 */
function blit(ctx: CanvasRenderingContext2D, s: State, t: Target, x: number, y: number, alpha = 1, soft = false): void {
  alpha *= s.appear;
  if (s.fade < 1) {
    ctx.globalAlpha = soft ? alpha * (1 - s.fade) : alpha;
    ctx.drawImage(t.cv[1 - t.front], x, y);
    ctx.globalAlpha = alpha * s.fade;
    ctx.drawImage(t.cv[t.front], x, y);
  } else {
    ctx.globalAlpha = alpha;
    ctx.drawImage(t.cv[t.front], x, y);
  }
  ctx.globalAlpha = 1;
}

/** Dev builds keep the cost of the last frames here, for the perf check. */
const STATS: number[] | null = import.meta.env?.DEV ? ((globalThis as unknown as { __landStats?: number[] }).__landStats = [] as number[]) : null;

export function drawLand(f: Frame, env: Env): void {
  const t0 = STATS ? performance.now() : 0;
  drawLandInner(f, env);
  if (STATS) { STATS.push(performance.now() - t0); if (STATS.length > 600) STATS.shift(); }
}

/** How long the land takes to rise out of the placeholder when it first shows, seconds. */
const APPEAR = 0.9;
/** The most the first light may take of a frame, ms. */
const FIRST_BUDGET = 3;

function drawLandInner(f: Frame, env: Env): void {
  load();
  const s = st;
  if (!s) { placeholder(f, env); return; }
  const still = f.still;
  // How fast the world's clock runs against real time: quick cycles fade quicker. (A step of more than a day is
  // the clock wrapping or a jump, not a speed.)
  const step = Math.abs(env.t - s.lastT);
  if (!still && f.dt > 0 && step < 160) s.rate += (step / f.dt - s.rate) * clamp(f.dt * 2);
  s.lastT = env.t;

  const L = lightAt(env);
  if (!s.shown) {
    // The first light: a still frame (reduced motion, a held frame) makes it at once, after the placeholder's first
    // paint; a moving one in slices of a few ms a frame, then the land rises out of the placeholder.
    if (still) {
      s.job = { L, i: 0, row: 0 };
      work(s, 0, true);
      swap(s, L, 0);
      s.appear = s.appearT = 1;
    } else {
      s.job ??= { L, i: 0, row: 0 };
      if (!work(s, FIRST_BUDGET, false)) { placeholder(f, env); return; }
      swap(s, s.job.L, 0);
      s.appear = s.appearT = 0;
    }
  } else if (still && lightDiff(L, s.shown) > 0.004) {
    s.job = { L, i: 0, row: 0 };
    work(s, 0, true);
    swap(s, L, 0);
  } else {
    if (s.fade < 1) s.fade = Math.min(1, s.fade + f.dt / s.fadeDur);
    // The first frame after waking (dt = 0): the world may have moved on a good while.
    if (f.dt === 0 && lightDiff(L, s.shown) > 0.1) { s.catchUp = true; s.fade = 1; s.job = null; }
    if (!s.job && s.fade >= 1 && lightDiff(L, s.shown) > 0.012) s.job = { L, i: 0, row: 0 };
    if (s.job && s.fade >= 1 && work(s, s.catchUp ? 3 : 1.4, false)) {
      swap(s, s.job.L, s.catchUp ? 0.7 : clamp(2.4 / Math.max(1, s.rate), 0.2, 2.4));
      s.catchUp = false;
    }
  }

  if (s.appear < 1) {
    s.appearT = still ? 1 : Math.min(1, s.appearT + f.dt / APPEAR);
    s.appear = smoothstep(0, 1, s.appearT);
    if (s.appear < 1) placeholder(f, env);
  }
  if (s.appear >= 1) f.planes.hide('base');
  const now = f.reduced ? 0 : f.now;
  const beat = pulse(now, f.reduced), fireK = beat * (1 - 0.5 * env.light);
  // What a plane was painted for: while that stands, a layer where nothing lives is only slid, not painted again.
  const rev = s.fade < 1 || s.appear < 1 ? '' : `${f.planes.version}.${s.swaps}`;
  s.n++;
  for (const layer of s.layers) {
    const { sheet, t, fire } = layer, name = sheet.name;
    if (name === 'edge' && f.tall) { f.planes.hide('edge'); layer.version = -1; continue; }
    const x = Math.round((name === 'cliff' ? f.cliffX : name === 'edge' ? f.viewR : 0) + sheet.x0);
    const y = Math.round((name === 'cliff' ? f.cliffY : name === 'edge' ? f.viewB - 360 : 0) + sheet.y0);
    const d = lean(f, sheet.depth);
    // Where something lives, every other frame is enough for it; the valley and the cliff take turns with the Guardian.
    const turn = (s.n + Number(name === 'guardian')) % 2 === 0;
    const stale = layer.version !== f.planes.version;
    if (stale || f.still || (fire || !rev ? turn : layer.rev !== rev)) {
      layer.rev = rev;
      layer.version = f.planes.version;
      // The cliff's plane holds the light the menu throws, the valley's its smoke, which drifts out of the sheet.
      const ctx = name === 'cliff' ? f.planes.open('cliff')
        : f.planes.open(name as PlaneName, x, name === 'vale' ? y - 40 : y, x + sheet.w, y + sheet.h);
      if (ctx) {
        blit(ctx, s, t, x, y);
        if (fire) {
          ctx.globalCompositeOperation = 'lighter';
          blit(ctx, s, fire, x, y, fireK, true);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (name === 'guardian') guardianLife(f, ctx, s, env, now, beat);
        if (name === 'vale') {
          river(ctx, s, env, now, beat);
          smoke(f, ctx, s, env, now);
          lamps(f, ctx, s, now);
        }
        if (name === 'cliff') cliffLife(f, ctx, s, env, d, now);
      }
    }
    if (name === 'guardian') sparks(f, s, env, d, now);
    if (name === 'cliff') fireflies(f, s, now, d);
    f.planes.move(name as PlaneName, d.x, d.y);
    s.mists.forEach((mi, i) => { if (mi.m.after === name) drift(f, s, env, mi, `mist${i}` as PlaneName, rev); });
  }
}

/** How far a bank of mist slides before it is painted again, native px. */
const MIST_RUN = 24;

/** A bank of mist, sliding on the wind: painted on the native grid, and slid from there. It tiles across. */
function drift(f: Frame, s: State, env: Env, mi: State['mists'][number], plane: PlaneName, rev: string): void {
  if (!f.reduced) mi.off = (mi.off + f.dt * mi.m.speed * (0.65 + env.wind * 0.65)) % WID;
  const a = clamp(env.fog * 1.15) * mi.m.alpha;
  if (a < 0.01) { f.planes.hide(plane); mi.rev = ''; return; }
  if (!rev || mi.rev !== rev || Math.abs(mi.off - mi.at) > MIST_RUN) {
    mi.rev = rev;
    mi.at = Math.round(mi.off);
    const over = MARGIN + MIST_RUN + 1;
    const ctx = f.planes.open(plane, -Infinity, mi.m.y0, Infinity, mi.m.y0 + mi.m.h, over);
    if (ctx) for (let mx = X0 + mi.at - WID; mx < f.viewR + over; mx += WID) if (mx + WID > f.viewL - over) blit(ctx, s, mi.t, mx, mi.m.y0, 1, true);
  }
  const d = lean(f, mi.m.depth);
  f.planes.move(plane, d.x + mi.off - mi.at, d.y);
  f.planes.show(plane, a);
}

/** How far a layer leans with the pointer, native px: the nearer, the farther. */
function lean(f: Frame, depth: number): { x: number; y: number } {
  return { x: -depth * f.px * 9, y: -depth * f.py * 3 };
}

/** The ember's beat, about 0.7..1: a slow double throb, like a heart at rest, with a flame's unrest over it. */
export function pulse(now: number, still: boolean): number {
  if (still) return 0.92;
  const p = (now / 3.4) % 1;
  const throb = Math.exp(-(((p - 0.12) / 0.07) ** 2)) + 0.62 * Math.exp(-(((p - 0.34) / 0.1) ** 2));
  return 0.76 + 0.2 * throb + 0.025 * Math.sin(now * 9.1) + 0.02 * Math.sin(now * 14.7 + 1);
}

/** His eyes, world px: two in the sight, which follow the pointer a little and close now and then. */
const EYES = [{ x: -26, y: 72 }, { x: -4, y: 71 }];

/** What lives in the Guardian: the ember's glow and its long flare, and the eyes. */
function guardianLife(f: Frame, ctx: CanvasRenderingContext2D, s: State, env: Env, now: number, beat: number): void {
  const night = 1 - env.light * 0.55, { x, y } = EMBER;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = s.appear * beat * 0.62 * night;
  ctx.drawImage(s.bloom, x - 120, y - 120);
  // The flare: four fine rays, a pixel wide, longer with each beat.
  const len = Math.round(30 + 26 * beat);
  ctx.fillStyle = '#ffcf80';
  for (let i = 1; i <= len; i++) {
    const a = (1 - i / len) ** 2 * beat * night;
    ctx.globalAlpha = s.appear * a * 0.8;
    ctx.fillRect(x - i, y, 1, 1); ctx.fillRect(x + i, y, 1, 1);
    ctx.globalAlpha = s.appear * a * 0.6;
    if (i < len * 0.8) { ctx.fillRect(x, y - i, 1, 1); ctx.fillRect(x, y + i, 1, 1); }
  }
  // The eyes. A blink is a slow one: it is a very old helm.
  const slot = Math.floor(now / 7.3), age = now - slot * 7.3 - 1 - h01(slot, 5, 9) * 4;
  const lid = f.reduced || age < 0 || age > 0.5 ? 0 : Math.sin((age / 0.5) * Math.PI);
  const gx = f.px * 2.4, gy = f.py * 0.8;
  for (const e of EYES) {
    const ex = e.x, ey = e.y;
    ctx.globalAlpha = s.appear * (0.5 + 0.3 * beat) * (1 - lid) * night;
    ctx.drawImage(s.glowSprite, ex - 16, ey - 16);
    ctx.globalAlpha = s.appear * (1 - lid) * 0.9;
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(ex - 1 + gx, ey - 1 + gy, 3, 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (lid > 0.35) {
    ctx.globalAlpha = s.appear * smoothstep(0.35, 0.9, lid);
    ctx.fillStyle = '#1a0a10';
    for (const e of EYES) ctx.fillRect(e.x - 8, e.y - 2, 16, 5);
  }
  ctx.globalAlpha = 1;
}

/** Sparks, out of the star and up past his helm on the wind. */
function sparks(f: Frame, s: State, env: Env, d: { x: number; y: number }, now: number): void {
  if (f.reduced) return;
  const ctx = f.air, x = EMBER.x + d.x, y = EMBER.y + d.y;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) {
    const T = 4.5 + 4 * h01(i, 1, 311), c = now / T + h01(i, 2, 311), n = Math.floor(c), a = c - n;
    const sx = x + (h01(i, n, 312) - 0.5) * 26 + a * T * (3 + env.wind * 9) + Math.sin(now * (0.9 + h01(i, 3, 311)) + i) * 7 * a;
    const sy = y - a * T * (13 + 9 * h01(i, 4, 311)) + (h01(i, n, 313) - 0.5) * 16;
    const k = Math.sin(Math.PI * Math.min(1, a * 1.15)) * (0.65 + 0.35 * Math.sin(now * 11 + i * 2.3));
    if (k < 0.05) continue;
    ctx.globalAlpha = s.appear * k;
    ctx.fillStyle = a < 0.25 ? '#ffe9a8' : a < 0.6 ? '#ff9a3c' : '#d8431e';
    const X = f.snap(sx), Y = f.snap(sy);
    ctx.fillRect(X, Y, 1, 1);
    if (i % 5 === 0) { ctx.globalAlpha *= 0.4; ctx.fillRect(X - 1, Y, 3, 1); ctx.fillRect(X, Y - 1, 1, 3); }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** Lit windows, each flickering on its own, going on one by one as the light goes. */
function lamps(f: Frame, ctx: CanvasRenderingContext2D, s: State, now: number): void {
  if (s.look.glow <= 0.02) return;
  ctx.globalCompositeOperation = 'lighter';
  for (const w of s.art.windows) {
    const k = clamp(s.look.glow * 4.2 - (w.v >> 6) * 0.9);
    if (k <= 0.02) continue;
    const fl = f.reduced ? 1 : 0.82 + 0.12 * Math.sin(now * (2.1 + (w.v & 7) * 0.4) + w.v) + 0.06 * Math.sin(now * 7.3 + w.v * 3);
    ctx.globalAlpha = s.appear * k * fl * 0.22;
    ctx.drawImage(s.glowSprite, 6, 6, 20, 20, Math.round(w.x) - 10, Math.round(w.y) - 10, 20, 20);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** Smoke from the chimneys, leaning with the wind. */
function smoke(f: Frame, ctx: CanvasRenderingContext2D, s: State, env: Env, now: number): void {
  if (f.reduced) return;
  s.art.chimneys.forEach((ch, c) => {
    if (c % 3 === 2) return;
    for (let i = 0; i < 9; i++) {
      const age = (now * 0.12 + i / 9 + c * 0.37) % 1;
      const x = ch.x + age * age * 34 * (env.wind * 0.8 + 0.35) + Math.sin(now * 0.7 + i * 2 + c) * age * 3;
      const y = ch.y - age * 32, r = Math.round(1 + age * 3);
      ctx.globalAlpha = s.appear * (1 - age) * 0.3 * Math.min(1, age * 7);
      ctx.fillStyle = i & 1 ? s.look.smoke : s.look.smokeLit;
      // Left between pixels: a puff this faint drifts softly instead of stepping.
      ctx.fillRect(x - r, y - (r >> 1), r * 2, Math.max(1, r));
      if (r > 1) ctx.fillRect(x - (r >> 1), y - r, r, r * 2);
    }
  });
  ctx.globalAlpha = 1;
}

/** The river: the sky's light sliding on it, and the ember's, until it freezes. */
function river(ctx: CanvasRenderingContext2D, s: State, env: Env, now: number, beat: number): void {
  if (s.look.frozen) return;
  const tick = Math.floor(now * 5);
  for (let j = 0; j < s.art.water.length; j++) {
    const r = s.art.water[j]!;
    for (let i = 0; i < r.w / 7; i++) {
      if (h01(i, j, 320 + ((tick + j * 3) >> 2)) > 0.42) continue;
      const x = r.x + 1 + Math.floor(h01(j, i, 330 + ((tick + j * 3) >> 2)) * (r.w - 5));
      const warm = h01(i, j, 331) < 0.4;
      ctx.globalAlpha = s.appear * (warm ? 0.55 * beat * (1 - 0.7 * env.light) : 0.4);
      ctx.fillStyle = warm ? '#ff9a48' : s.look.glitter;
      ctx.fillRect(x, r.y, 2 + ((i + j) % 3), 1);
    }
  }
  ctx.globalAlpha = 1;
}

/** The cliff's turf at a place on it, in world px. */
export function turfAt(art: LandArt, f: Frame, x: number): number {
  const i = Math.max(0, Math.min(art.cliffTop.length - 1, Math.round(x) - CLIFF.x0));
  return f.cliffY + art.cliffTop[i]!;
}

/** On the cliff: the wanderer and the fire, ribbons on the swords, fireflies, and the light a chosen menu stone throws. */
function cliffLife(f: Frame, ctx: CanvasRenderingContext2D, s: State, env: Env, d: { x: number; y: number }, now: number): void {
  const at = (x: number) => ({ x: f.cliffX + x, y: turfAt(s.art, f, x) });
  const hearth = at(f.hearthX), hero = at(f.heroX);
  ctx.save();
  ctx.translate(hearth.x, hearth.y - 1);
  drawHearth(ctx, env, now, s.appear, s.glowSprite);
  ctx.restore();
  drawPennants(ctx, env, now, s.appear, [at(-22), at(-11), at(1)]);
  drawWanderer(ctx, hero.x, hero.y, now, env, s.appear, s.glowSprite);
  if (f.lit.k > 0.01) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = s.appear * f.lit.k * 0.26;
    // The menu does not lean with the cliff, so neither does its light.
    ctx.drawImage(s.bloom, Math.round(f.lit.x - d.x) - 120, Math.round(f.lit.y - d.y) - 120);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Fireflies over the cliff and the valley on summer nights. */
function fireflies(f: Frame, s: State, now: number, d: { x: number; y: number }): void {
  const a = s.look.summerNight;
  if (a < 0.03 || f.reduced) return;
  const ctx = f.air;
  ctx.fillStyle = s.look.fly;
  for (let i = 0; i < 40; i++) {
    const bx = f.viewL + h01(i, 1, 5) * (f.viewR - f.viewL), by = 278 + h01(i, 2, 5) * 80;
    const x = bx + Math.sin(now * (0.3 + h01(i, 3, 5) * 0.3) + i) * 12;
    const y = by + Math.sin(now * (0.4 + h01(i, 4, 5) * 0.3) + i * 2) * 7;
    const blink = Math.max(0, Math.sin(now * (0.8 + h01(i, 5, 5)) + i * 1.7));
    if (blink < 0.05) continue;
    ctx.globalAlpha = s.appear * a * blink;
    ctx.fillRect(f.snap(x + d.x * 0.8), f.snap(y + d.y), 1, 1);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the placeholder

/** Silhouettes of the land, made once: the far range, the ridges and the cliff (world px; the cliff from its tip). */
let shapes: { far: Path2D; hills: Path2D; cliff: Path2D } | null = null;

function band(top: (x: number) => number, x0: number, x1: number, bottom: number): Path2D {
  const p = new Path2D();
  p.moveTo(x0, bottom);
  for (let x = x0; x <= x1; x += 2) p.lineTo(x, Math.round(top(x)));
  p.lineTo(x1, bottom);
  p.closePath();
  return p;
}

/**
 * What shows while the land is made ready (a fraction of a second): its big shapes as flat silhouettes in the hour's
 * haze, so the sky never hangs over nothing. The Guardian is left to loom up out of the haze with the rest.
 */
function placeholder(f: Frame, env: Env): void {
  shapes ??= {
    far: band((x) => 214 + (noise1(x * 0.011, 101) - 0.5) * 90, X0, X1, 420),
    hills: band((x) => 262 + (noise1(x * 0.014, 5) - 0.5) * 44, X0, X1, 420),
    cliff: band((x) => (x > -12 ? 8 + (x + 12) * 6 : (noise1(x * 0.035, 130) - 0.5) * 7), CLIFF.x0, CLIFF.x1, CLIFF.y1),
  };
  const L = lightAt(env);
  const tone = (k: number): string => css([L.haze[0] + (L.dark[0] - L.haze[0]) * k, L.haze[1] + (L.dark[1] - L.haze[1]) * k, L.haze[2] + (L.dark[2] - L.haze[2]) * k]);
  const ctx = f.planes.open('base');
  if (!ctx) return;
  ctx.fillStyle = tone(0.22);
  ctx.fill(shapes.far);
  ctx.fillStyle = tone(0.46);
  ctx.fill(shapes.hills);
  ctx.save();
  ctx.translate(f.cliffX, f.cliffY);
  ctx.fillStyle = tone(0.95);
  ctx.fill(shapes.cliff);
  ctx.restore();
}
