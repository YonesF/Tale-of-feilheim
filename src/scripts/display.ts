/**
 * Display settings (T-083, D-061): the resolution frame and fullscreen.
 *
 * The whole game (the title screen, the creator, the opening film, the play view, its HUD and panels, the toasts)
 * lives in one frame, `.game-frame` in index.html. With the resolution on Auto the frame is the window, as before.
 * With a fixed size it is laid out at that size in CSS pixels, as a window of that size would be on any screen (so
 * a dense screen never gets the phone layout), and scaled uniformly to fit the window, centred, with black around
 * it; the renderer counts the frame's CSS pixels as its screen pixels, so its integer scaling works from the size. The frame is a size container (`container: frame / size` in base.css), so the layout's breakpoints
 * read the frame and not the window.
 *
 * Fullscreen is live and never stored: browsers enter it only from a user gesture. The desktop game's fullscreen is its
 * window's, which remembers it (T-130, desktop/main.cjs).
 *
 * Everything above "The live display of this page" is pure, so Node tests import it without a browser.
 */
import { desktop } from './desktop.ts';
import { RESOLUTIONS, ZOOMS, getSettings, onSettingsChange, updateSettings, type Resolution, type Zoom } from './settings.ts';
import { zoomSteps } from '../game/engine/view.ts';

export const RESOLUTION_LABELS: Record<Resolution, string> = {
  auto: 'Auto',
  '1280x720': '1280 × 720',
  '1600x900': '1600 × 900',
  '1920x1080': '1920 × 1080',
};

export const ZOOM_LABELS: Record<Zoom, string> = { normal: 'Normal', far: 'Far', farthest: 'Farthest' };

/** The size of a fixed resolution in pixels (the frame's CSS pixels); null for Auto. */
export function resolutionSize(res: Resolution): { w: number; h: number } | null {
  if (res === 'auto') return null;
  const [w, h] = res.split('x').map(Number);
  return { w, h };
}

export interface FrameFit {
  /** The frame's layout size in CSS pixels. */
  cssW: number;
  cssH: number;
  /** The uniform scale that fits the frame into the available area (1 on Auto). */
  scale: number;
  /** The scaled frame's top-left corner in CSS pixels, snapped to whole screen pixels. */
  left: number;
  top: number;
}

/**
 * Where the frame goes in an area of `availW` × `availH` CSS pixels at `dpr` screen pixels per CSS pixel.
 * Auto (or an empty area) fills the area unscaled; a fixed size keeps its 16:9 and is centred.
 */
export function fitFrame(availW: number, availH: number, res: Resolution, dpr: number): FrameFit {
  const size = resolutionSize(res);
  if (!size || !(availW > 0) || !(availH > 0)) return { cssW: availW, cssH: availH, scale: 1, left: 0, top: 0 };
  const d = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  // The layout size does not depend on the density: 1280 × 720 lays out as a 1280 × 720 window everywhere.
  const cssW = size.w;
  const cssH = size.h;
  const scale = Math.min(availW / cssW, availH / cssH);
  const snap = (v: number) => Math.max(0, Math.round(v * d) / d);
  return { cssW, cssH, scale, left: snap((availW - cssW * scale) / 2), top: snap((availH - cssH * scale) / 2) };
}

export type FullscreenState = 'unavailable' | 'off' | 'on' | 'browser';

/**
 * The note under the Fullscreen switch: only while the browser's own fullscreen holds it On (the tab fits 1280 × 720).
 * Worded for every system: F11 on Windows and Linux, but Ctrl+Cmd+F or the green button on a Mac.
 */
export function fullscreenNote(state: FullscreenState): string {
  return state === 'browser' ? "Your browser is in fullscreen. Leave it with the browser's own fullscreen key (F11)." : '';
}

/**
 * The note shown once a request for fullscreen is refused. Browsers grant it only from a click or a key press, so a
 * gamepad's press (read by polling) is refused: this says what works instead of leaving the switch silently Off.
 */
export const FULLSCREEN_REFUSED_NOTE = 'Fullscreen needs a mouse click or a key press (or F11).';

/**
 * Whether CSS zoom puts a zoomed element's box in the window's pixels, the space the mouse's clientX is in, given
 * the measured width of a 10 px box inside `zoom: 2`. Standardized zoom (Chrome 128+, Firefox 126+) measures 20;
 * legacy zoom (older Chrome, perhaps Safari) measures 10, and no zoom at all measures 10: both take the transform.
 */
export function zoomMeasuresInWindowPixels(measured: number): boolean {
  return Math.abs(measured - 20) < 0.5;
}

/** The Settings controls this page can offer: Fullscreen unless the browser has none, Resolution unless on touch. */
export interface ScreenOptions {
  fullscreen: FullscreenState;
  resolution: boolean;
  /** The camera distances that differ on this screen (T-147); a single one is not offered. */
  zooms?: readonly Zoom[];
}

// ── The live display of this page ──────────────────────────────────────
const COARSE = '(pointer: coarse)';
const BROWSER_FULLSCREEN = '(display-mode: fullscreen)';
const media = (q: string): MediaQueryList | null => (typeof matchMedia === 'function' ? matchMedia(q) : null);

/** Phones and tablets (a coarse primary pointer) always fill the screen: the resolution is neither offered nor applied. */
export function resolutionOffered(): boolean {
  return media(COARSE)?.matches === false;
}

export function activeResolution(): Resolution {
  return resolutionOffered() ? getSettings().resolution : 'auto';
}

/**
 * 'on' while the page is fullscreen; 'browser' while the browser itself is (F11), which only F11 leaves;
 * 'unavailable' where the page cannot go fullscreen (an iPhone, an iframe without permission).
 */
export function fullscreenState(): FullscreenState {
  if (desktop) return desktop.isFullscreen() ? 'on' : 'off';
  if (typeof document === 'undefined') return 'unavailable';
  if (document.fullscreenElement) return 'on';
  if (media(BROWSER_FULLSCREEN)?.matches) return 'browser';
  return document.fullscreenEnabled ? 'off' : 'unavailable';
}

export function screenOptions(): ScreenOptions {
  if (typeof window === 'undefined') return { fullscreen: fullscreenState(), resolution: resolutionOffered() };
  const size = resolutionSize(activeResolution());
  const dpr = size ? 1 : Math.min(window.devicePixelRatio || 1, 3);
  const w = (size?.w ?? window.innerWidth) * dpr;
  const h = (size?.h ?? window.innerHeight) * dpr;
  return { fullscreen: fullscreenState(), resolution: resolutionOffered(), zooms: zoomSteps(w, h, h > w * 1.15) };
}

/**
 * Points every open Fullscreen switch at the real state, without announcing a change. `extraNote` (a refusal) shows
 * under a switch left Off until the next sync.
 */
export function syncFullscreen(extraNote = ''): void {
  if (typeof document === 'undefined') return;
  const state = fullscreenState();
  const on = state === 'on' || state === 'browser';
  for (const sw of document.querySelectorAll<HTMLElement>('[role="switch"][data-setting="fullscreen"]')) {
    sw.setAttribute('aria-checked', String(on));
    const text = sw.querySelector('.g-switch-text');
    if (text) text.textContent = on ? 'On' : 'Off';
    if (state === 'browser') sw.setAttribute('aria-disabled', 'true');
    else sw.removeAttribute('aria-disabled');
    const field = sw.closest('.g-field');
    const noteText = fullscreenNote(state) || (on ? '' : extraNote);
    let note = field?.querySelector('.g-field-note');
    if (!note && field && noteText) {
      note = document.createElement('p');
      note.className = 'g-faint g-field-note';
      field.append(note);
    }
    if (noteText) note!.textContent = noteText;
    else note?.remove();
  }
}

/**
 * Asks the browser for fullscreen (or out of it). A refusal leaves the switch where the browser is, with no console
 * error; a refused request to enter adds FULLSCREEN_REFUSED_NOTE under it.
 */
export function setFullscreen(on: boolean): void {
  const state = fullscreenState();
  if (state === 'unavailable' || state === 'browser' || (state === 'on') === on) return syncFullscreen();
  // The window answers through onFullscreen (initDisplay), which points the switch at the new state.
  if (desktop) return desktop.setFullscreen(on);
  try {
    const asked = on ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen();
    void Promise.resolve(asked).then(
      () => syncFullscreen(),
      () => syncFullscreen(on ? FULLSCREEN_REFUSED_NOTE : ''),
    );
  } catch {
    syncFullscreen(on ? FULLSCREEN_REFUSED_NOTE : '');
  }
}

/** The Display tab's two new controls; false for any other name or a wrong value (pause.ts's applySettingChange). */
export function applyDisplayChange({ name, value }: { name: string; value: unknown }): boolean {
  if (name === 'fullscreen' && typeof value === 'boolean') {
    setFullscreen(value);
    return true;
  }
  if (name === 'resolution' && RESOLUTIONS.includes(value as Resolution)) {
    updateSettings((d) => void (d.resolution = value as Resolution));
    return true;
  }
  if (name === 'zoom' && ZOOMS.includes(value as Zoom)) {
    updateSettings((d) => void (d.zoom = value as Zoom));
    return true;
  }
  return false;
}

let zoomChecked: boolean | undefined;
/**
 * Measured once in this browser: may the frame be scaled by CSS zoom? Only where zoom reports the canvas's box in
 * the window's pixels, because the mouse's aim divides clientX by that box (game.ts); elsewhere the transform does.
 */
export function zoomMapsPointer(): boolean {
  if (zoomChecked !== undefined) return zoomChecked;
  const outer = document.createElement('div');
  outer.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;zoom:2';
  const inner = document.createElement('div');
  inner.style.cssText = 'width:10px;height:10px';
  outer.append(inner);
  document.body.append(outer);
  zoomChecked = zoomMeasuresInWindowPixels(inner.getBoundingClientRect().width);
  outer.remove();
  return zoomChecked;
}

/**
 * Lays the frame out for the active resolution: `<html data-resolution>` and the frame's size, place and scale, and
 * `<html data-frame-zoom>` where zoom may do the scaling (base.css).
 */
export function applyFrame(frame: HTMLElement, root: HTMLElement = document.documentElement): void {
  const res = activeResolution();
  if (res === 'auto') {
    delete root.dataset.resolution;
    delete root.dataset.frameZoom;
    for (const v of ['--frame-w', '--frame-h', '--frame-x', '--frame-y', '--frame-zx', '--frame-zy', '--frame-scale']) frame.style.removeProperty(v);
    return;
  }
  const fit = fitFrame(window.innerWidth, window.innerHeight, res, window.devicePixelRatio || 1);
  root.dataset.resolution = res;
  if (zoomMapsPointer()) root.dataset.frameZoom = '';
  else delete root.dataset.frameZoom;
  frame.style.setProperty('--frame-w', `${fit.cssW}px`);
  frame.style.setProperty('--frame-h', `${fit.cssH}px`);
  frame.style.setProperty('--frame-x', `${fit.left}px`);
  frame.style.setProperty('--frame-y', `${fit.top}px`);
  frame.style.setProperty('--frame-zx', `${fit.left / fit.scale}px`);
  frame.style.setProperty('--frame-zy', `${fit.top / fit.scale}px`);
  frame.style.setProperty('--frame-scale', String(fit.scale));
}

/** Once, from main.ts: fits the frame now and again on every window, zoom, pointer, setting or fullscreen change. */
export function initDisplay(frame: HTMLElement): void {
  const refit = () => applyFrame(frame);
  refit();
  // F11 resizes the window too, and not every browser reports display-mode changes: the switch is checked on resize.
  window.addEventListener('resize', () => {
    refit();
    syncFullscreen();
  });
  // A move to a screen of another density changes devicePixelRatio, sometimes without a resize.
  const watchDensity = () =>
    media(`(resolution: ${window.devicePixelRatio || 1}dppx)`)?.addEventListener(
      'change',
      () => {
        refit();
        watchDensity();
      },
      { once: true },
    );
  watchDensity();
  media(COARSE)?.addEventListener('change', refit);
  onSettingsChange((next, prev) => {
    if (next.resolution !== prev.resolution) refit();
  });
  document.addEventListener('fullscreenchange', () => syncFullscreen());
  if (desktop) {
    desktop.onFullscreen(() => syncFullscreen());
    // As players expect from a game. Esc belongs to the game's own menus.
    // Alt may be let go first, and the Enter that stays down would go on as an ordinary one and press a button.
    let altEnter = false;
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' && !e.repeat) altEnter = e.altKey && !e.ctrlKey && !e.metaKey;
        if (e.key !== 'F11' && !(e.key === 'Enter' && altEnter)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) setFullscreen(fullscreenState() !== 'on');
      },
      true,
    );
  }
  media(BROWSER_FULLSCREEN)?.addEventListener('change', () => syncFullscreen());
}
