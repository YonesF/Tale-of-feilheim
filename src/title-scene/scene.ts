/**
 * The living title scene (T-110, T-167): mounts a stack of canvases (planes.ts) behind the title's menu and draws the world through a slow
 * cycle of days and seasons. Sky, sun, moon, stars, clouds and aurora come from sky.ts; the land, the Guardian and
 * the wanderer from land.ts; falling snow, rain, leaves and the like from weather.ts; the time and weather from
 * clock.ts.
 *
 * One pixel size for everything: the canvases are small (about 640 × 360 native pixels) and shown enlarged by a whole
 * number of device pixels, and the menu and the logo are laid out in the same pixel (`--dot` in base.css).
 *
 * It draws only while the title is shown and the page visible. With reduced motion (also when it is switched on or
 * off while the title shows) the clock stops and it holds one calm frame of that moment; switched off, the cycle
 * goes on from there. Should anything fail, the scene removes itself, and the painted backdrop behind it shows.
 */
import { onSettingsChange, reducedMotion } from '../scripts/settings.ts';
import { envAt, startTime, titleSpeed, wrapTime } from './clock.ts';
import { drawLand, onLandChange } from './land.ts';
import { drawSky } from './sky.ts';
import { drawBough } from './bough.ts';
import { drawWeather } from './weather.ts';
import type { Env, Frame } from './types.ts';
import { fitFor, stageFor, type Fit, type Stage } from './fit.ts';
import { Planes } from './planes.ts';
import './scene.css';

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

/** Dev builds keep the first frames' costs here (sky, land and weather, ms), for the perf check. */
const FRAMES: number[][] | null = import.meta.env?.DEV ? ((globalThis as unknown as { __titleFrames?: number[][] }).__titleFrames = []) : null;

/** Mounts the scene into the title; returns its teardown. Never throws: on failure it leaves the title as it was. */
export function mountTitleScene(title: HTMLElement): () => void {
  try {
    return mount(title);
  } catch (e) {
    console.warn('Title scene: could not start; the plain backdrop shows instead.', e);
    return () => {};
  }
}

function mount(title: HTMLElement): () => void {
  const abort = new AbortController();
  const { signal } = abort;
  let planes: Planes | null = null;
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
    planes?.remove();
  };
  /** Any failure while drawing: stop, take the canvases away (the older backdrop shows) and say so once. */
  const broke = (e: unknown) => {
    if (dead) return;
    console.warn('Title scene: stopped after an error; the plain backdrop shows instead.', e);
    teardown();
  };

  try {
    const host = title.querySelector('.title-scene') ?? title;
    const stack = planes = new Planes(host);
    const menu = title.querySelector<HTMLElement>('[data-title-menu]')!;
    // ?titleTime and ?titleSpeed are for development only.
    const dev = Boolean(import.meta.env.DEV);
    const start = dev ? startTime(location.search) : 0;
    const speed = dev ? titleSpeed(location.search) : 1;
    let last = 0;
    let settle = 0;
    let wasReduced: boolean | null = null;
    // The pointer (tx, ty), and the lean that follows it in two steps, so it sets off and settles softly.
    let px = 0, py = 0, qx = 0, qy = 0, tx = 0, ty = 0;
    let fixedT: number | null = null;
    let patch: Partial<Env> | null = null;

    // The layout the scene reads (the menu's box and the logo's), measured only when it may have moved.
    let fit: Fit = { n: 2, vw: 0, vh: 0, shape: 'wide' };
    let stage: Stage | null = null;
    let u = 2;
    let dirty = true;
    let box: DOMRect | null = null;
    const invalidate = () => { dirty = true; };
    const size = () => {
      if (!dirty) return;
      dirty = false;
      const dpr = window.devicePixelRatio || 1;
      // The frame may be enlarged by the Resolution setting: layout pixels are then larger than the page's.
      const r = title.getBoundingClientRect(), zoom = title.offsetWidth ? r.width / title.offsetWidth : 1;
      fit = fitFor(Math.max(1, Math.round(r.width * dpr)), Math.max(1, Math.round(r.height * dpr)), dpr);
      const { n, vw, vh } = fit;
      u = n / dpr;
      const css = u / (zoom || 1);
      title.style.setProperty('--dot', `${css}px`);
      title.dataset.fit = fit.shape;
      box = host.getBoundingClientRect();
      const m = menu.getBoundingClientRect(), l = title.querySelector('.title-name')!.getBoundingClientRect();
      stage = stageFor(fit, (m.right - box.left) / u, (m.top - box.top) / u, (l.bottom - box.top) / u);
      stack.layout({ vw, vh, n, css, gx: stage.gx, oy: stage.oy });
      aim();
    };

    // The item under the pointer, else the focused one: its rune's light falls on the scene as well.
    let lit = { x: 0, y: 0, k: 0 }, litTo = 0;
    const aim = () => {
      const at = menu.querySelector<HTMLElement>('.btn:hover, .btn:focus');
      litTo = at ? 1 : 0;
      if (!at || !box) return;
      const b = at.getBoundingClientRect();
      lit = { x: (b.left - box.left) / u + 14, y: (b.top + b.height / 2 - box.top) / u, k: lit.k };
    };

    const draw = (now: number, dt: number, reduced: boolean, still: boolean) => {
      size();
      const t = fixedT ?? sceneTime(now, reduced, start, speed);
      const env: Env = patch ? { ...envAt(t), ...patch } : envAt(t);
      const { vw, vh } = fit, { gx, oy, tip, turf, heroX, hearthX } = stage!;
      lit.k = still ? litTo : lit.k + (litTo - lit.k) * (1 - Math.exp(-dt * 12));
      const frame: Frame = {
        planes: stack, air: stack.open('air', undefined, undefined, undefined, undefined, 0)!, snap: (v) => Math.round(v * fit.n) / fit.n, viewL: -gx, viewR: vw - gx, viewT: -oy, viewB: vh - oy,
        cliffX: tip - gx, cliffY: turf - oy, heroX, hearthX, tall: fit.shape === 'tall',
        lit: { x: lit.x - gx, y: lit.y - oy, k: lit.k },
        px, py, dt, now, reduced, still,
      };
      const t0 = FRAMES ? performance.now() : 0;
      drawSky(frame, env);
      const t1 = FRAMES ? performance.now() : 0;
      drawLand(frame, env);
      const t2 = FRAMES ? performance.now() : 0;
      drawWeather(frame, env);
      drawBough(frame, env);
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
        const k = 1 - Math.exp(-dt * 7);
        qx += (tx - qx) * k;
        qy += (ty - qy) * k;
        const dx = (qx - px) * k, dy = (qy - py) * k;
        px += dx;
        py += dy;
        // The layers come to rest on whole device pixels: eased there as the lean slows to nothing.
        const speed = dt ? Math.hypot(dx, dy) / dt : 0;
        stack.loose += (Math.min(1, speed / 0.06) - stack.loose) * (1 - Math.exp(-dt * 6));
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
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) menu.addEventListener(type, () => { requestAnimationFrame(aim); if (reducedMotion()) wake(); }, { signal });
    document.addEventListener('visibilitychange', wake, { signal });
    // Motion switched on or off, in the game's settings or the system's: restart the loop (or let it settle).
    unSettings = onSettingsChange(wake);
    if (typeof matchMedia === 'function') matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', wake, { signal });
    // The title is shown and hidden by toggling [hidden]: start and stop with it.
    watch = new MutationObserver(() => { if (title.hidden) stack.release(); wake(); });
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
