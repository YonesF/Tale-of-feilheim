/**
 * The title scene's land (T-110): far peaks, a ridge, forested hills, the castle on its crag with its bridge, the
 * valley wood, the cliff where the knight kneels, and dark firs at the edges, each a parallax layer.
 *
 * The layers are painted once as material maps (land-paint.ts). For each light and season they are recoloured
 * (land-light.ts) into offscreen canvases, a few rows per frame within a small time budget; when a new set is ready
 * it fades in over the old one, so dusk, night, snow and spring arrive smoothly. Per frame only small things move:
 * the knight's cape, mist, window light, the gate's fire, chimney smoke, banners, the waterfall and fireflies.
 */
import type { Env, Frame } from './types.ts';
import { M, type Sheet } from './land-sheet.ts';
import { albedo, buildPalette, lightAt, recolor, recolorMist, type Light, type Palette, type RGB } from './land-light.ts';
import { CAPE_PHASES, CAPE_WINDS, X0, X1, WID, paintCapes, paintLand, type LandArt, type Mist } from './land-paint.ts';
import { clamp, h01, noise1, smoothstep } from './land-util.ts';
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


interface Look { smoke: string; smokeLit: string; banner: string; bannerDark: string; fall: string; ground: string; fly: string; glow: number; gateGlow: number; summerNight: number; frozen: boolean }

interface State {
  art: LandArt;
  layers: { sheet: Sheet; t: Target }[];
  mists: { m: Mist & { after: string }; t: Target; off: number }[];
  capes: Target[];
  all: Target[];
  /** The light shown, and the light being made ready. */
  shown: Light | null;
  job: { L: Light; i: number; row: number } | null;
  fade: number;
  fadeDur: number;
  look: Look;
  glowSprite: HTMLCanvasElement;
  lastT: number;
  rate: number;
  /** The scene woke to a light far from the one shown: make the new one a little faster and fade to it sooner. */
  catchUp: boolean;
  capePhase: number;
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
  const done = (m: LandMessage) => {
    if (settled) return;
    settled = true;
    st = init(m.art, m.capes);
    if (STATS) (globalThis as unknown as { __landAt?: number }).__landAt = Math.round(performance.now());
    notify();
  };
  const here = () => {
    if (settled) return;
    const run = () => {
      if (settled) return;
      try { done({ art: paintLand(), capes: paintCapes() }); }
      catch (e) { settled = true; console.warn('Title scene: the land could not be painted.', e); }
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 400 });
    else setTimeout(run, 30);
  };
  try {
    const wk = new Worker(new URL('./land-worker.ts', import.meta.url), { type: 'module' });
    // A worker that never answers (blocked, or its script failed to load silently) gives way to the main thread.
    const late = setTimeout(() => { wk.terminate(); here(); }, WORKER_TIMEOUT_MS);
    wk.onmessage = (e: MessageEvent<LandMessage>) => { clearTimeout(late); wk.terminate(); done(e.data); };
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

/** A sheet to recolour; sheets of one kind (the cape's frames) may share their palette. */
function sheetTarget(s: Sheet, shared?: { pal?: Palette; L?: Light }): Target {
  const own: { pal?: Palette; L?: Light } = shared ?? {};
  return {
    w: s.w, h: s.h, img: null, buf: null, cv: [canvas(s.w, s.h), canvas(s.w, s.h)], front: 0,
    begin(L) { if (own.L !== L) { own.pal = buildPalette(s, L, own.pal); own.L = L; } },
    paint(buf, y0, y1) { recolor(s, own.pal!, buf, y0, y1); },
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

function init(art: LandArt, capeSheets: Sheet[]): State {
  const layers = art.sheets.map((sheet) => ({ sheet, t: sheetTarget(sheet) }));
  const mists = art.mists.map((m) => ({ m, t: mistTarget(m), off: 0 }));
  const capePal = {};
  const capes = capeSheets.map((c) => sheetTarget(c, capePal));
  const all = [...layers.map((l) => l.t), ...mists.map((m) => m.t), ...capes];
  // A soft warm halo for lit windows and the gate.
  const g = canvas(32, 32);
  const gc = g.getContext('2d')!;
  const grad = gc.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255, 196, 120, 1)');
  grad.addColorStop(0.3, 'rgba(255, 150, 70, 0.45)');
  grad.addColorStop(1, 'rgba(255, 120, 50, 0)');
  gc.fillStyle = grad;
  gc.fillRect(0, 0, 32, 32);
  return { art, layers, mists, capes, all, shown: null, job: null, fade: 1, fadeDur: 2, look: lookOf(null), glowSprite: g, lastT: NaN, rate: 1, catchUp: false, capePhase: 0, appear: 1, appearT: 1 };
}

const css = (c: RGB, a = 1): string => `rgba(${Math.round(clamp(c[0]) * 255)}, ${Math.round(clamp(c[1]) * 255)}, ${Math.round(clamp(c[2]) * 255)}, ${a})`;
const lit = (L: Light, a: RGB, d: number): RGB => [a[0] * (L.amb[0] + L.key[0] * d), a[1] * (L.amb[1] + L.key[1] * d), a[2] * (L.amb[2] + L.key[2] * d)];

function lookOf(L: Light | null): Look {
  if (!L) return { smoke: '#000', smokeLit: '#000', banner: '#000', bannerDark: '#000', fall: '#000', ground: '#070711', fly: '#000', glow: 0, gateGlow: 0, summerNight: 0, frozen: false };
  const sm: RGB = [L.haze[0] * 0.55 + L.amb[0] * 0.35, L.haze[1] * 0.55 + L.amb[1] * 0.35, L.haze[2] * 0.55 + L.amb[2] * 0.35];
  const ban = albedo(M.BANNER, 0, L.weights);
  return {
    smoke: css(sm), smokeLit: css([sm[0] + L.key[0] * 0.2, sm[1] + L.key[1] * 0.2, sm[2] + L.key[2] * 0.2]),
    banner: css(lit(L, ban, 0.9)), bannerDark: css(lit(L, ban, 0.1)),
    fall: css([0.75 * (L.amb[0] + L.key[0]) + 0.1, 0.85 * (L.amb[1] + L.key[1]) + 0.1, L.amb[2] + L.key[2] + 0.1], 0.55),
    ground: css(L.dark), fly: 'rgb(220, 255, 140)',
    glow: L.glow, gateGlow: L.gate, summerNight: L.weights.summer * clamp(L.glow * 1.4 - 0.2) * (1 - L.snow), frozen: L.snow > 0.55,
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
  const { ctx } = f;
  const now = f.reduced ? 0 : f.now;
  const wind = env.wind;
  for (const { sheet, t } of s.layers) {
    const dx = -sheet.depth * f.px * 6, dy = -sheet.depth * f.py * 2;
    blit(ctx, s, t, sheet.x0 + dx, sheet.y0 + dy);
    if (sheet.name === 'castle') castleLife(f, s, env, dx, dy, now);
    if (sheet.name === 'cliff') {
      cape(f, s, wind, dx, dy);
      fireflies(f, s, now, dx, dy);
    }
    if (sheet.name === 'edge' && f.viewB > 270) {
      // Below the painted land on tall screens: the dark ground goes on.
      ctx.globalAlpha = s.appear;
      ctx.fillStyle = s.look.ground;
      ctx.fillRect(f.viewL - 8, 271 + dy, f.viewR - f.viewL + 16, f.viewB - 270 + 8);
      ctx.globalAlpha = 1;
    }
    for (const mi of s.mists) {
      if (mi.m.after !== sheet.name) continue;
      if (!f.reduced) mi.off = (mi.off + f.dt * mi.m.speed * (0.65 + wind * 0.65)) % WID;
      const a = clamp(env.fog) * mi.m.alpha;
      if (a < 0.01) continue;
      const mx = -mi.m.depth * f.px * 6, my = -mi.m.depth * f.py * 2;
      const x = X0 + mx + ((mi.off % WID) + WID) % WID - WID;
      // The mist tiles across: only the copies that show are drawn.
      if (x + WID > f.viewL) blit(ctx, s, mi.t, x, mi.m.y0 + my, a, true);
      if (x + WID < f.viewR) blit(ctx, s, mi.t, x + WID, mi.m.y0 + my, a, true);
    }
  }
}

/** Window light, the gate's fire, smoke, banners and the waterfall. */
function castleLife(f: Frame, s: State, env: Env, dx: number, dy: number, now: number): void {
  const { ctx } = f;
  const look = s.look;
  const art = s.art;
  // Smoke from the chimneys, leaning with the wind.
  if (!f.reduced) {
    for (let c = 0; c < art.chimneys.length; c++) {
      const ch = art.chimneys[c];
      for (let i = 0; i < 7; i++) {
        const age = (now * 0.22 + i / 7 + c * 0.37) % 1;
        const x = ch.x + dx + age * age * 26 * (env.wind * 0.8 + 0.4) + Math.sin(now * 0.9 + i * 2 + c) * age * 2;
        const y = ch.y + dy - age * 22;
        const r = 1 + age * 3.2;
        ctx.globalAlpha = s.appear * (1 - age) * 0.38 * Math.min(1, age * 6);
        ctx.fillStyle = i & 1 ? look.smoke : look.smokeLit;
        ctx.fillRect(Math.round(x - r), Math.round(y - r * 0.6), Math.round(r * 2), Math.round(r * 1.2));
        ctx.fillRect(Math.round(x - r * 0.6), Math.round(y - r), Math.round(r * 1.2), Math.round(r * 2));
      }
    }
    ctx.globalAlpha = s.appear;
  }
  // Banners on the spires.
  ctx.globalAlpha = s.appear;
  const dir = env.wind < -0.05 ? -1 : 1;
  const aw = Math.abs(env.wind);
  for (let b = 0; b < art.banners.length; b++) {
    const bn = art.banners[b];
    for (let i = 0; i < bn.len; i++) {
      const wav = f.reduced ? 0 : Math.sin(now * (4 + aw * 4) - i * 0.9 + b) * (i / bn.len) * (1.2 + aw);
      const droop = (1 - Math.min(1, aw * 1.5 + 0.3)) * i * 0.5;
      const hgt = i > bn.len - 3 ? (i === bn.len - 1 ? 1 : 2) : 3;
      ctx.fillStyle = Math.sin(now * 4 - i * 0.9 + b) > 0.3 ? look.banner : look.bannerDark;
      ctx.fillRect(bn.x + dx + (i + 1) * dir, Math.round(bn.y + dy + wav + droop), 1, hgt);
    }
  }
  // The waterfall's streaks (still when it freezes).
  if (!look.frozen && !f.reduced) {
    ctx.fillStyle = look.fall;
    for (const fl of art.falls) {
      const len = fl.y1 - fl.y0;
      for (let k = 0; k < 9; k++) {
        const y = fl.y0 + ((now * 34 + k * 23.7) % len);
        ctx.fillRect(Math.round(fl.x + dx + (k & 1) - 0.5 + (y - fl.y0) * 0.04), y + dy, 1, 3);
      }
    }
  }
  // Lit windows glow, each flickering on its own.
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  if (look.glow > 0.02)
    for (const w of art.windows) {
      const on = clamp(look.glow * 4.2 - (w.v >> 6) * 0.9);
      if (on <= 0.02) continue;
      const fl = f.reduced ? 1 : 0.82 + 0.12 * Math.sin(now * (2.1 + (w.v & 7) * 0.4) + w.v) + 0.06 * Math.sin(now * 7.3 + w.v * 3);
      const r = 2.5 + Math.max(w.w, w.h) * 0.7;
      ctx.globalAlpha = s.appear * on * fl * 0.38;
      ctx.drawImage(s.glowSprite, w.x + dx - r, w.y + dy - r, r * 2, r * 2);
    }
  // The gate's fire, lighting the end of the bridge.
  const g = art.gate;
  const gf = f.reduced ? 1 : 0.8 + 0.12 * Math.sin(now * 3.1) + 0.08 * Math.sin(now * 8.7);
  ctx.globalAlpha = s.appear * look.gateGlow * gf * 0.55;
  ctx.drawImage(s.glowSprite, g.x + dx - 16, g.y + dy - 14, 32, 28);
  ctx.globalAlpha = s.appear * look.gateGlow * gf * 0.35 * look.glow;
  ctx.drawImage(s.glowSprite, g.x + dx - 30, g.y + dy - 22, 60, 44);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** The knight's cape, streaming in the wind. */
function cape(f: Frame, s: State, wind: number, dx: number, dy: number): void {
  const w = Math.abs(wind);
  let wi = 0;
  for (let i = 1; i < CAPE_WINDS.length; i++) if (Math.abs(CAPE_WINDS[i] - w) < Math.abs(CAPE_WINDS[wi] - w)) wi = i;
  if (!f.reduced) s.capePhase = (s.capePhase + f.dt * (0.7 + w * 1.6)) % 1;
  const p = f.reduced ? 0 : Math.floor(s.capePhase * CAPE_PHASES) % CAPE_PHASES;
  blit(f.ctx, s, s.capes[wi * CAPE_PHASES + p], s.art.capeAt.x + dx, s.art.capeAt.y + dy);
}

/** Fireflies over the cliff and the wood on summer nights. */
function fireflies(f: Frame, s: State, now: number, dx: number, dy: number): void {
  const a = s.look.summerNight;
  if (a < 0.03 || f.reduced) return;
  const { ctx } = f;
  ctx.fillStyle = s.look.fly;
  for (let i = 0; i < 18; i++) {
    const bx = 150 + h01(i, 1, 5) * 300, by = 196 + h01(i, 2, 5) * 50;
    const x = bx + Math.sin(now * (0.3 + h01(i, 3, 5) * 0.3) + i) * 9;
    const y = by + Math.sin(now * (0.4 + h01(i, 4, 5) * 0.3) + i * 2) * 5;
    const blink = Math.max(0, Math.sin(now * (0.8 + h01(i, 5, 5)) + i * 1.7));
    if (blink < 0.05) continue;
    ctx.globalAlpha = s.appear * a * blink;
    ctx.fillRect(x + dx * 0.8, y + dy, 1, 1);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the placeholder

/** Silhouettes of the land, made once: far peaks, the hills, the castle's crag and the near cliff (native px). */
let shapes: { far: Path2D; hills: Path2D; crag: Path2D; cliff: Path2D } | null = null;

function band(top: (x: number) => number, x0: number, x1: number, bottom: number): Path2D {
  const p = new Path2D();
  p.moveTo(x0, bottom);
  for (let x = x0; x <= x1; x += 2) p.lineTo(x, Math.round(top(x)));
  p.lineTo(x1, bottom);
  p.closePath();
  return p;
}

/**
 * What shows while the land is painted (a fraction of a second): the land's big shapes as flat silhouettes in the
 * hour's haze, so the sky never hangs over nothing and the real land can rise out of them.
 */
function placeholder(f: Frame, env: Env): void {
  shapes ??= {
    far: band((x) => 112 + (noise1(x * 0.013, 101) - 0.5) * 56 + smoothstep(200, 420, x) * 16, X0, X1, 272),
    hills: band((x) => 178 + (noise1(x * 0.018, 5) - 0.5) * 28 + (noise1(x * 0.06, 6) - 0.5) * 6 - smoothstep(120, 300, x) * 4, X0, X1, 272),
    crag: (() => {
      const p = band((x) => 153 + (noise1(x * 0.08, 44) - 0.5) * 10, 322, 470, 272);
      p.moveTo(294, 272); p.lineTo(304, 206); p.lineTo(320, 168); p.lineTo(326, 158); p.lineTo(326, 272); p.closePath();
      p.moveTo(468, 160); p.lineTo(476, 200); p.lineTo(496, 272); p.lineTo(466, 272); p.closePath();
      p.moveTo(232, 272); p.lineTo(230, 190); p.lineTo(236, 156); p.lineTo(252, 152); p.lineTo(262, 180); p.lineTo(250, 240); p.lineTo(242, 272); p.closePath();
      return p;
    })(),
    cliff: (() => {
      const top = (x: number): number => 207 + (noise1(x * 0.04, 31) - 0.5) * 6 - smoothstep(0, -150, x) * 6;
      const p = new Path2D();
      p.moveTo(X0, 274);
      for (let x = X0; x <= 318; x += 2) p.lineTo(x, Math.round(top(x)));
      p.lineTo(322, 211); p.lineTo(326, 218); p.lineTo(324, 226); p.lineTo(330, 236); p.lineTo(328, 248); p.lineTo(336, 262); p.lineTo(340, 274);
      p.closePath();
      return p;
    })(),
  };
  const L = lightAt(env);
  const tone = (k: number): string => {
    const c: RGB = [L.haze[0] + (L.dark[0] - L.haze[0]) * k, L.haze[1] + (L.dark[1] - L.haze[1]) * k, L.haze[2] + (L.dark[2] - L.haze[2]) * k];
    return css(c);
  };
  const { ctx } = f;
  ctx.fillStyle = tone(0.22);
  ctx.fill(shapes.far);
  ctx.fillStyle = tone(0.5);
  ctx.fill(shapes.hills);
  ctx.fillStyle = tone(0.68);
  ctx.fill(shapes.crag);
  ctx.fillStyle = tone(0.95);
  ctx.fill(shapes.cliff);
  ctx.fillRect(f.viewL - 8, 262, f.viewR - f.viewL + 16, Math.max(12, f.viewB - 262 + 8));
}
