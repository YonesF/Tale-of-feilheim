/**
 * The living title scene (T-110): mounts a canvas behind the title's menu and draws the world through a slow cycle
 * of days and seasons. Sky, sun, moon, stars, clouds and aurora come from sky.ts; the land, the castle and the
 * knight from land.ts; falling snow, rain, leaves and the like from weather.ts; the time and weather from clock.ts.
 *
 * It draws only while the title is shown and the page visible. With reduced motion (also when it is switched on or
 * off while the title shows) the clock stops and it holds one calm frame of that moment; switched off, the cycle
 * goes on from there. Should anything fail, the scene removes itself, and the older backdrop behind it shows.
 */
import { onSettingsChange, reducedMotion } from '../scripts/settings.ts';
import { envAt, startTime, titleSpeed, wrapTime } from './clock.ts';
import { drawLand, onLandChange } from './land.ts';
import { drawSky } from './sky.ts';
import { drawBough } from './bough.ts';
import { drawWeather } from './weather.ts';
import { H, LEFT, W, type Env, type Frame } from './types.ts';
import './scene.css';

/** The largest canvas width drawn (device pixels): beyond it the browser scales up, which costs nothing. */
const MAX_W = 1920;

/** On tall screens: the native y the wanderer stands on (with a little air), and the width the knight and castle need. */
const KNEEL_Y = 212;
const TALL_SPAN = 236;

/**
 * Where the native view sits on a canvas of cw × ch device pixels: cover the screen, keep the castle in view.
 * `logoTop` (device px from the canvas's top) is where the logo begins on a tall screen, where it stacks with the
 * menu across the middle: the castle and the wanderer are framed in the space above it.
 */
export function frameFor(cw: number, ch: number, logoTop?: number): { s: number; ox: number; oy: number } {
  const aspect = cw / ch;
  if (aspect < 1.2) {
    // Tall: the castle and the knight across the top, above the logo; the menu below on the dark ground. As large
    // as the space above the logo allows, at most as large as shows the knight and the whole castle, and never so
    // small that the world's west edge shows.
    const above = logoTop && logoTop > 0 ? logoTop : ch * 0.36;
    let s = Math.min(above / KNEEL_Y, cw / TALL_SPAN);
    s = Math.max(s, cw / (W - LEFT));
    // Room to spare goes above, as sky, so the knight stays just over the logo.
    const oy = Math.max(0, above - KNEEL_Y * s);
    return { s, ox: cw - W * s, oy };
  }
  // Wide: as tall as the screen, the castle at the right; past 480 wide the world goes on to the left.
  let s = ch / H;
  if (W * s < cw) s = Math.max(s, cw / (W - LEFT));
  return { s, ox: cw - W * s, oy: ch - H * s };
}

/**
 * The scene's clock, kept across visits to the title in one session: scene seconds `t` at real second `at`. It runs
 * on while the title is away (the world has moved on when it comes back), and stands still while motion is reduced.
 */
const clock = { t: NaN, at: 0, moving: false };

/** Scene seconds at real second `now`: `start` the first time, then on at `speed` while moving, held while reduced. */
function sceneTime(now: number, reduced: boolean, start: number, speed: number): number {
  if (clock.t !== clock.t) clock.t = start;
  // A frame after a still one starts from where the clock stood, so switching motion back on never jumps.
  else if (!reduced && clock.moving) clock.t = wrapTime(clock.t + Math.max(0, now - clock.at) * speed);
  clock.at = now;
  clock.moving = !reduced;
  return clock.t;
}

/** Dev builds keep the first frames' costs here (sky, land, weather and the menu's shade, ms), for the perf check. */
const FRAMES: number[][] | null = import.meta.env?.DEV ? ((globalThis as unknown as { __titleFrames?: number[][] }).__titleFrames = []) : null;

/** Mounts the scene into the title; returns its teardown. Never throws: on failure it leaves the title as it was. */
export function mountTitleScene(title: HTMLElement): () => void {
  try {
    return mount(title);
  } catch (e) {
    title.querySelector(':scope > .ts-canvas')?.remove();
    console.warn('Title scene: could not start; the plain backdrop shows instead.', e);
    return () => {};
  }
}

function mount(title: HTMLElement): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'ts-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const abort = new AbortController();
  const { signal } = abort;
  let raf = 0;
  let dead = false;
  let watch: MutationObserver | null = null;
  let sizes: ResizeObserver | null = null;
  let unLand = (): void => {};
  let unSettings = (): void => {};

  const teardown = () => {
    if (dead) return;
    dead = true;
    abort.abort();
    watch?.disconnect();
    sizes?.disconnect();
    unLand();
    unSettings();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    canvas.remove();
  };
  /** Any failure while drawing: stop, take the canvas away (the older backdrop shows) and say so once. */
  const broke = (e: unknown) => {
    if (dead) return;
    console.warn('Title scene: stopped after an error; the plain backdrop shows instead.', e);
    teardown();
  };

  try {
    title.append(canvas);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('no 2D context');
    // ?titleTime and ?titleSpeed are for development only.
    const dev = Boolean(import.meta.env.DEV);
    const start = dev ? startTime(location.search) : 0;
    const speed = dev ? titleSpeed(location.search) : 1;
    let last = 0;
    let settle = 0;
    let wasReduced: boolean | null = null;
    let px = 0, py = 0, tx = 0, ty = 0;
    let cw = 0, ch = 0;
    let fixedT: number | null = null;
    let patch: Partial<Env> | null = null;

    // The layout the scene reads (the canvas's box, the logo's, the menu's), measured only when it may have moved.
    let box: DOMRect | null = null;
    let nameBox: DOMRect | null = null;
    let menuBox: DOMRect | null = null;
    let dirty = true;
    const shade = newShade();
    const invalidate = () => { dirty = true; };
    const measure = () => {
      if (!dirty) return;
      dirty = false;
      box = canvas.getBoundingClientRect();
      const r = title.querySelector<HTMLElement>('.title-name')?.getBoundingClientRect();
      nameBox = r && r.width && r.height ? r : null;
      menuBox = null;
      for (const el of title.querySelectorAll<HTMLElement>('[data-title-menu], [data-title-save]')) {
        const e = el.getBoundingClientRect();
        if (!e.width || !e.height) continue;
        menuBox = menuBox ? union(menuBox, e) : e;
      }
      shade.stale = true;
    };

    const size = () => {
      measure();
      const r = box!;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      let w = Math.max(1, Math.round(r.width * dpr));
      let h = Math.max(1, Math.round(r.height * dpr));
      if (w > MAX_W) { h = Math.round((h * MAX_W) / w); w = MAX_W; }
      if (w !== cw || h !== ch) { canvas.width = cw = w; canvas.height = ch = h; shade.stale = true; }
    };

    /** Where the logo begins, in canvas pixels (undefined while it is not laid out). */
    const logoTop = (): number | undefined => (nameBox && box && box.height ? (nameBox.top - box.top) * (ch / box.height) : undefined);

    const draw = (now: number, dt: number, reduced: boolean, still: boolean) => {
      size();
      const t = fixedT ?? sceneTime(now, reduced, start, speed);
      const env: Env = patch ? { ...envAt(t), ...patch } : envAt(t);
      const { s, ox, oy } = frameFor(cw, ch, logoTop());
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#070711';
      ctx.fillRect(0, 0, cw, ch);
      ctx.setTransform(s, 0, 0, s, ox, oy);
      const frame: Frame = {
        ctx, s,
        viewL: Math.max(LEFT, -ox / s), viewR: Math.min(W, (cw - ox) / s), viewB: (ch - oy) / s,
        px, py, dt, now, reduced, still,
      };
      const t0 = FRAMES ? performance.now() : 0;
      drawSky(frame, env);
      const t1 = FRAMES ? performance.now() : 0;
      drawLand(frame, env);
      const t2 = FRAMES ? performance.now() : 0;
      drawWeather(frame, env);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawBough(ctx, env, Math.min(s, cw / 380, ch / 290));
      if (box && box.width) shadeMenu(ctx, shade, cw, ch, cw / box.width, box, nameBox, menuBox, env);
      if (FRAMES && FRAMES.length < 600) {
        const t3 = performance.now();
        FRAMES.push([Math.round(t0), +(t1 - t0).toFixed(1), +(t2 - t1).toFixed(1), +(t3 - t2).toFixed(1)]);
      }
    };

    const tick = (ms: number) => {
      raf = 0;
      if (dead || title.hidden || document.hidden) return;
      try {
        const now = ms / 1000;
        const dt = last ? Math.min(0.1, now - last) : 0;
        last = now;
        // The pointer leans the layers a little; eased so it glides.
        const k = 1 - Math.exp(-dt * 3);
        px += (tx - px) * k;
        py += (ty - py) * k;
        const reduced = reducedMotion();
        // Motion switched on or off: a new still frame needs its settling frames again.
        if (reduced !== wasReduced) { settle = 0; wasReduced = reduced; }
        // Only reduced motion (and hold()) makes a still frame; the first frame after waking moves on as usual.
        draw(now, dt, reduced, reduced);
        // A still frame is drawn over four frames, so its one-off painting (clouds, the moon) follows the first paint.
        if (!reduced || ++settle < 4) raf = requestAnimationFrame(tick);
      } catch (e) {
        broke(e);
      }
    };
    const wake = () => {
      invalidate();
      if (!dead && !raf && !title.hidden && !document.hidden) { last = 0; settle = 0; raf = requestAnimationFrame(tick); }
    };

    window.addEventListener('pointermove', (e) => {
      tx = Math.max(-1, Math.min(1, (e.clientX / innerWidth) * 2 - 1));
      ty = Math.max(-1, Math.min(1, (e.clientY / innerHeight) * 2 - 1));
    }, { signal, passive: true });
    window.addEventListener('title-portrait-ready', wake, { signal });
    window.addEventListener('resize', wake, { signal });
    title.addEventListener('scroll', invalidate, { signal, passive: true });
    document.addEventListener('visibilitychange', wake, { signal });
    // Motion switched on or off, in the game's settings or the system's: restart the loop (or let it settle).
    unSettings = onSettingsChange(wake);
    if (typeof matchMedia === 'function') matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', wake, { signal });
    // The title is shown and hidden by toggling [hidden]: start and stop with it.
    watch = new MutationObserver(wake);
    watch.observe(title, { attributes: true, attributeFilter: ['hidden'] });
    // The logo and the menu change size as fonts load and as items show or hide.
    if (typeof ResizeObserver === 'function') {
      sizes = new ResizeObserver(invalidate);
      sizes.observe(title);
      for (const el of title.querySelectorAll('.title-name, [data-title-menu], [data-title-save]')) sizes.observe(el);
    }
    document.fonts?.ready.then(invalidate, () => {});
    // The land's maps are painted off the main thread: draw again when they arrive (a still frame has no loop).
    unLand = onLandChange(wake);
    wake();

    if (import.meta.env.DEV)
      (window as unknown as { __titleScene: unknown }).__titleScene = {
        /** Holds the scene at t seconds (null resumes the cycle). */
        hold(t: number | null, over: Partial<Env> | null = null) {
          fixedT = t; patch = over; last = 0;
          if (dead) return;
          try { draw(performance.now() / 1000, 0, reducedMotion(), t !== null || reducedMotion()); } catch (e) { broke(e); }
          if (t === null) wake();
        },
        env: (t: number) => envAt(t),
      };
  } catch (e) {
    teardown();
    throw e;
  }
  return teardown;
}

function union(a: DOMRect, b: DOMRect): DOMRect {
  const l = Math.min(a.left, b.left), t = Math.min(a.top, b.top);
  return new DOMRect(l, t, Math.max(a.right, b.right) - l, Math.max(a.bottom, b.bottom) - t);
}

// ── The menu's shade ───────────────────────────────────────────────────────────────────────────────────────────

/** The shade is painted at 1/SHADE_K of the canvas's size and drawn scaled up (it is soft). */
const SHADE_K = 10;

/** The shade's ink: the scene's darkest blue-black. */
const INK = [7, 7, 17] as const;

/** The shade's canvas, whether the layout may have moved, and the pools it was last painted for. */
interface Shade { c: HTMLCanvasElement | null; stale: boolean; key: string }
const newShade = (): Shade => ({ c: null, stale: true, key: '' });

/** A soft pool over a box (canvas px): deepest (k) inside `core` times its half size, gone by `edge` times it. */
interface Pool { cx: number; cy: number; hx: number; hy: number; core: number; edge: number; k: number }

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Paints the shade (the ink, its alpha the pools' depth 0..1): rounded, flat-cored pools that fade out wide. */
function paintShade(sh: Shade, cw: number, ch: number, pools: readonly Pool[]): void {
  const w = Math.max(2, Math.ceil(cw / SHADE_K)), h = Math.max(2, Math.ceil(ch / SHADE_K));
  // Observers fire more often than the layout really moves: paint only for new pools.
  const key = `${w}x${h}:` + pools.map((p) => [p.cx, p.cy, p.hx, p.hy].map((v) => Math.round(v / 2)).join(',')).join(';');
  if (key === sh.key && sh.c) return;
  sh.key = key;
  sh.c ??= document.createElement('canvas');
  const c = sh.c;
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  const img = x.createImageData(w, h);
  const d = img.data;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const X = (px + 0.5) * SHADE_K, Y = (py + 0.5) * SHADE_K;
      let a = 0;
      for (const p of pools) {
        const ux = Math.abs(X - p.cx) / p.hx, uy = Math.abs(Y - p.cy) / p.hy;
        // A rounded-box distance (between an ellipse and a squircle): 1 on the box's edge, flat across the middle.
        const dist = Math.cbrt(ux * ux * ux + uy * uy * uy);
        const v = p.k * (1 - smooth(p.core, p.edge, dist));
        if (v > a) a = v;
      }
      const i = (py * w + px) * 4;
      d[i] = INK[0]; d[i + 1] = INK[1]; d[i + 2] = INK[2];
      // A little ordered dither on the alpha keeps the long fade free of bands once scaled up.
      d[i + 3] = Math.max(0, Math.min(255, Math.round(a * 255 + (((px ^ (py << 1)) & 3) - 1.5) * 0.5)));
    }
  }
  x.putImageData(img, 0, 0);
}

/**
 * A soft dark pool behind the logo and the menu, so the words read on any sky: deeper by day, deeper still over
 * snow in sunlight; flat under the "Tale of" ribbon, the wordmark and every menu item, fading out wide so it reads
 * as shadow, not as a panel. Its shape is painted again only when the layout moves.
 */
function shadeMenu(ctx: CanvasRenderingContext2D, sh: Shade, cw: number, ch: number, k: number, box: DOMRect,
  name: DOMRect | null, menu: DOMRect | null, env: Env): void {
  if (!name && !menu) return;
  if (sh.stale) {
    sh.stale = false;
    const pools: Pool[] = [];
    const pool = (r: DOMRect, gx: number, gy: number, core: number, edge: number, kk: number) => pools.push({
      cx: (r.left + r.width / 2 - box.left) * k, cy: (r.top + r.height / 2 - box.top) * k,
      hx: Math.max(1, (r.width / 2) * k * gx), hy: Math.max(1, (r.height / 2) * k * gy), core, edge, k: kk,
    });
    // The logo (with its ribbon) and the menu: a flat core over the words, then a long, soft fall-off.
    if (name) pool(name, 0.98, 1.1, 0.72, 2.1, 0.84);
    if (menu) pool(menu, 1.08, 1.04, 0.8, 2.1, 1);
    paintShade(sh, cw, ch, pools);
  }
  // Deeper by day, and deeper still on snow under a bright sky.
  const depth = Math.min(0.86, 0.58 + 0.2 * env.light + 0.1 * env.snow * env.light);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = depth;
  ctx.drawImage(sh.c!, 0, 0, cw, ch);
  ctx.restore();
}
