/**
 * Engine core: fixed-step loop, input, integer-scaled renderer and a pooled
 * particle system. Everything is torn down through one AbortSignal.
 */
import type { Zoom } from '../../scripts/settings.ts';
import { ZOOM_MAX, viewScale } from './view.ts';

// ── Loop ──────────────────────────────────────────────────────────────────
export class Loop {
  private raf = 0;
  private clock: Worker | null = null;
  private last = 0;
  private acc = 0;
  private running = false;
  readonly step = 1 / 60;
  /** Rolling CPU timings in ms (moving averages) plus the worst frame, for performance checks. */
  readonly perf = { frame: 16.7, update: 0, render: 0, worst: 0 };
  private update: (dt: number) => void;
  private render: (alpha: number) => void;

  constructor(update: (dt: number) => void, render: (alpha: number) => void) {
    this.update = update;
    this.render = render;
  }

  /** Goes on without a picture while the page is hidden: friends are still playing, and may need what this game moves (T-180). */
  unseen(): void {
    if (this.clock) return;
    this.stop();
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    this.clock = new Worker(new URL('./clock.ts', import.meta.url), { type: 'module' });
    this.clock.onmessage = () => {
      if (!this.running || !this.clock) return;
      const now = performance.now();
      this.acc += Math.min(0.25, (now - this.last) / 1000);
      this.last = now;
      while (this.acc >= this.step) { this.update(this.step); this.acc -= this.step; }
    };
  }

  start(): void {
    if (this.clock) this.stop();
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    const tick = (now: number) => {
      if (!this.running) return;
      // Clamp long frames (tab switches, breakpoints) to avoid a spiral.
      const interval = now - this.last;
      this.acc += Math.min(0.1, interval / 1000);
      this.last = now;
      const t0 = performance.now();
      let steps = 0;
      while (this.acc >= this.step && steps < 5) {
        this.update(this.step);
        this.acc -= this.step;
        steps++;
      }
      const t1 = performance.now();
      // Interpolate between physics steps so 120/144 Hz screens stay smooth.
      this.render(this.acc / this.step);
      const t2 = performance.now();
      const p = this.perf;
      p.frame += (interval - p.frame) * 0.05;
      p.update += (t1 - t0 - p.update) * 0.05;
      p.render += (t2 - t1 - p.render) * 0.05;
      p.worst = Math.max(p.worst, t2 - t0);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    this.clock?.terminate();
    this.clock = null;
    cancelAnimationFrame(this.raf);
  }

  get isRunning(): boolean {
    return this.running;
  }
}

// ── Input ─────────────────────────────────────────────────────────────────
export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'interact'
  | 'attack'
  | 'dash'
  | 'skill'
  // Slot 2 of the skill tree (T-077): Q, RB on a pad.
  | 'skill2'
  | 'map'
  | 'help'
  | 'back'
  // The bag key opens the equipment screen in the story; the other three are the Hearthwild’s hand (D-148).
  | 'use'
  | 'bag'
  | 'slotNext'
  | 'slotPrev'
  // The skill tree (T-076): P, LS on a pad.
  | 'tree';

import { keyAction } from './keybinds.ts';

export class Input {
  private down = new Set<Action>();
  private heldKeys = new Map<string, Action>();
  private pressed = new Set<Action>();
  /** Actions held on a gamepad (T-010); isDown() reads both sets, so a key going up never drops a held button. */
  private padDown = new Set<Action>();
  /** Set while a DOM panel owns the keyboard. */
  uiCapture = false;
  private padUsed = false;
  onAction: ((a: Action) => void) | null = null;

  /**
   * True when a gamepad was used more recently than the keyboard or the touch pads (D-035): prompts
   * name its buttons, and `<html data-pad>` rings focus. The pad moves focus by script, and once the
   * mouse has focused something, Chrome rings no focus a script moves until a key is pressed.
   */
  get usingPad(): boolean {
    return this.padUsed;
  }
  set usingPad(on: boolean) {
    this.padUsed = on;
    document.documentElement.toggleAttribute('data-pad', on);
  }

  constructor(signal: AbortSignal) {
    signal.addEventListener('abort', () => document.documentElement.removeAttribute('data-pad'), { once: true });
    window.addEventListener(
      'keydown',
      (e) => {
        this.usingPad = false;
        const a = keyAction(e.code) ?? (e.key === 'Escape' ? 'back' : undefined);
        if (!a) return;
        // The site's loading curtain owns the keyboard until it is gone (Esc skips it).
        if (document.getElementById('duel-loader')) return;
        const target = e.target instanceof Element ? e.target : null;
        // Text fields keep their keys; a range slider is not one, so M and H still switch panels from it.
        const typing = target?.closest('input:not([type="range"]), textarea, [contenteditable="true"]');
        if (typing && a !== 'back') return;
        // Held Esc, M or H must not open and close their menu over and over.
        if (e.repeat && (a === 'back' || a === 'map' || a === 'help' || a === 'bag' || a === 'tree')) {
          e.preventDefault();
          return;
        }
        if (this.uiCapture) {
          // Native menu navigation and local shortcuts take priority over rebound panel keys.
          if (e.defaultPrevented || ['Enter', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
          // Panels and menus handle their own keys (Space scrolls, Enter and Space press buttons
          // and toggle <summary>); only the meta actions are forwarded (TD-031).
          if (a === 'back' || a === 'map' || a === 'help' || a === 'bag' || a === 'tree') {
            e.preventDefault();
            this.onAction?.(a);
          }
          return;
        }
        e.preventDefault();
        if (!e.repeat) this.pressed.add(a);
        this.heldKeys.set(e.code, a);
        this.down.add(a);
        this.onAction?.(a);
      },
      { signal },
    );
    window.addEventListener(
      'keyup',
      (e) => {
        const a = this.heldKeys.get(e.code);
        if (!a) return;
        this.heldKeys.delete(e.code);
        for (const held of this.heldKeys.values()) if (held === a) return;
        this.down.delete(a);
      },
      { signal },
    );
    window.addEventListener('blur', () => this.clear(), { signal });
  }

  /** A click is a single attack edge, independent of any held keyboard or pad button. */
  mouseStrike(): void {
    if (this.uiCapture) return;
    this.usingPad = false;
    this.pressed.add('attack');
    this.onAction?.('attack');
  }

  /** Binds an on-screen button to an action (multi-touch safe). */
  bindButton(el: HTMLElement, a: Action, signal: AbortSignal): void {
    const press = (e: PointerEvent) => {
      e.preventDefault();
      this.usingPad = false;
      el.classList.add('is-down');
      this.down.add(a);
      this.pressed.add(a);
      this.onAction?.(a);
      // Capture keeps the press alive if the thumb drifts off the button; it can throw
      // when the pointer is already gone, which must never cost the press itself.
      try {
        el.setPointerCapture?.(e.pointerId);
      } catch {
        /* the press still counts */
      }
    };
    const release = () => {
      el.classList.remove('is-down');
      this.down.delete(a);
    };
    el.addEventListener('pointerdown', press, { signal });
    el.addEventListener('pointerup', release, { signal });
    el.addEventListener('pointercancel', release, { signal });
    el.addEventListener('lostpointercapture', release, { signal });
    el.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }

  /**
   * Gamepad input for play (T-010): `held` replaces the pad's held actions, and each action in
   * `pressed` counts as a key going down (it reaches onAction). While a panel is open the game
   * sends nothing here; menus get the pad through GameUI.padNav().
   */
  pad(held: Iterable<Action>, pressed: Iterable<Action> = []): void {
    this.padDown = new Set(held);
    for (const a of pressed) {
      this.pressed.add(a);
      this.onAction?.(a);
    }
  }

  isDown(a: Action): boolean {
    return this.down.has(a) || this.padDown.has(a);
  }
  wasPressed(a: Action): boolean {
    return this.pressed.has(a);
  }
  consume(a: Action): void {
    this.pressed.delete(a);
  }
  endFrame(): void {
    this.pressed.clear();
  }
  clear(): void {
    this.heldKeys.clear();
    this.down.clear();
    this.pressed.clear();
    this.padDown.clear();
  }
}

// ── Renderer ──────────────────────────────────────────────────────────────
export type Frame = readonly [number, number, number, number];

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  w = 384;
  h = 216;
  scale = 1;
  /** What lies above and below a view shorter than the screen, behind the canvas (T-147); made when first needed. */
  private skirt: HTMLCanvasElement | null = null;
  private skirtRows = { top: 0, foot: 0 };
  /** The atlas, or a canvas copy with the wanderer's look painted over the hero frames (T-044). */
  private atlas: HTMLImageElement | HTMLCanvasElement;
  private frames: Record<string, Frame>;
  private auxAtlas: HTMLImageElement | null = null;
  private auxFrames: Record<string, Frame> | null = null;
  private auxTints = new Map<string, HTMLCanvasElement>();

  constructor(host: HTMLElement, atlas: HTMLImageElement | HTMLCanvasElement, frames: Record<string, Frame>) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'g-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    host.append(this.canvas);
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
    this.atlas = atlas;
    this.frames = frames;
  }

  /** Swaps in a repainted atlas (a cape worn at the Cloakwright's, T-046); the tints rebuild from it on next use. */
  setAtlas(atlas: HTMLImageElement | HTMLCanvasElement): void {
    if (this.atlas === atlas) return;
    this.atlas = atlas;
    this.tints.clear();
  }

  /** Draws with another atlas of the same layout for a moment (another player's look, T-143), keeping this one's tints. */
  withAtlas(atlas: HTMLImageElement | HTMLCanvasElement, draw: () => void): void {
    const own = this.atlas;
    this.atlas = atlas;
    try {
      draw();
    } finally {
      this.atlas = own;
    }
  }

  /** Attaches a secondary lazy-loaded realm atlas (e.g. Aurelheim). */
  setSecondaryAtlas(atlas: HTMLImageElement | null, frames: Record<string, Frame> | null): void {
    if (this.auxAtlas === atlas && this.auxFrames === frames) return;
    this.auxAtlas = atlas;
    this.auxFrames = frames;
    this.auxTints.clear();
  }

  /**
   * Integer device-pixel scaling so every art pixel is the same size. `maxH` is the
   * world's height: a taller view would only show empty space above the vault.
   */
  resize(cssW: number, cssH: number, portrait: boolean, maxH = Infinity, zoom: Zoom = 'normal', areaW = Infinity): void {
    // A fixed Resolution (T-083, D-061) is laid out in CSS pixels and scaled to the screen: count those as its pixels.
    const dpr = document.documentElement.hasAttribute('data-resolution') ? 1 : Math.min(window.devicePixelRatio || 1, 3);
    const devW = Math.max(1, Math.floor(cssW * dpr));
    const devH = Math.max(1, Math.floor(cssH * dpr));
    const s = viewScale(devW, devH, portrait, zoom, areaW);
    const out = zoom !== 'normal';
    this.scale = s;
    this.w = Math.min(out ? ZOOM_MAX.w : 560, Math.floor(devW / s));
    this.h = Math.min(maxH, out ? ZOOM_MAX.h : portrait ? 300 : 270, Math.floor(devH / s));
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.canvas.style.width = `${(this.w * s) / dpr}px`;
    this.canvas.style.height = `${(this.h * s) / dpr}px`;
    this.ctx.imageSmoothingEnabled = false;
    // A third of the room goes to the sky: more of it would have to invent treetops, and the ground is only ground.
    const room = out ? Math.max(0, Math.ceil(devH / s) - this.h) : 0;
    const top = Math.round(room * 0.32);
    this.skirtRows = { top, foot: room - top };
    this.canvas.classList.toggle('is-out', room > 0);
    this.canvas.style.transform = room ? `translateY(${((top - room / 2) * s) / dpr}px)` : '';
    if (room && !this.skirt) {
      this.skirt = document.createElement('canvas');
      this.skirt.className = 'g-skirt';
      this.skirt.setAttribute('aria-hidden', 'true');
      this.canvas.before(this.skirt);
    }
    if (!this.skirt) return;
    this.skirt.hidden = !room;
    this.skirt.width = this.w;
    this.skirt.height = this.h + room;
    this.skirt.style.width = this.canvas.style.width;
    this.skirt.style.height = `${(this.skirt.height * s) / dpr}px`;
  }

  /** After a frame, zoomed out over a place one view tall: its sky and its ground go on past the edges, into the dark. */
  drawSkirt(): void {
    const { top: sky, foot } = this.skirtRows;
    const g = sky + foot ? this.skirt?.getContext('2d') : null;
    if (!g) return;
    const { w, h } = this;
    g.imageSmoothingEnabled = false;
    for (const [top, edge, n] of [[true, sky, sky], [false, sky + h, foot]] as const) {
      g.save();
      g.translate(0, edge);
      g.scale(1, -1);
      if (top) g.drawImage(this.canvas, 0, 0, w, n, 0, 0, w, n);
      g.restore();
      // Only the deepest soil goes on, back and forth: more would mirror the town in it like a lake.
      const soil = 14;
      if (!top) for (let y = 0, k = 0; y < n; y += soil, k++) {
        g.save();
        g.translate(0, edge + y + (k % 2 ? 0 : soil));
        if (k % 2 === 0) g.scale(1, -1);
        g.drawImage(this.canvas, 0, h - soil, w, soil, 0, 0, w, soil);
        g.restore();
      }
      const dark = g.createLinearGradient(0, edge, 0, top ? 0 : edge + n);
      dark.addColorStop(0, 'rgba(7, 6, 12, 0)');
      dark.addColorStop(0.45, `rgba(7, 6, 12, ${top ? 0.78 : 0.6})`);
      dark.addColorStop(1, `rgba(7, 6, 12, ${top ? 1 : 0.94})`);
      g.fillStyle = dark;
      g.fillRect(0, top ? 0 : edge, w, n);
    }
  }

  has(key: string): boolean {
    return key in this.frames || Boolean(this.auxFrames && key in this.auxFrames);
  }

  size(key: string): Frame {
    return this.frames[key] ?? this.auxFrames?.[key] ?? [0, 0, 0, 0];
  }

  private lookup(key: string): { f: Frame; aux: boolean } | null {
    if (key in this.frames) return { f: this.frames[key], aux: false };
    if (this.auxFrames && key in this.auxFrames) return { f: this.auxFrames[key], aux: true };
    return null;
  }

  /**
   * Draws a frame with its top-left at (x, y), rounded to whole pixels.
   * `tint` paints the frame's silhouette in one flat colour (hit flashes, afterimages).
   */
  draw(key: string, x: number, y: number, flip = false, alpha = 1, tint?: string): void {
    const found = this.lookup(key);
    if (!found) return;
    const { f, aux } = found;
    const ctx = this.ctx;
    const src = tint ? this.tinted(tint, aux) : aux ? this.auxAtlas! : this.atlas;
    const dx = Math.round(x);
    const dy = Math.round(y);
    if (alpha !== 1) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(dx + f[2], dy);
      ctx.scale(-1, 1);
      ctx.drawImage(src, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
      ctx.restore();
    } else ctx.drawImage(src, f[0], f[1], f[2], f[3], dx, dy, f[2], f[3]);
    if (alpha !== 1) ctx.globalAlpha = 1;
  }

  /** Draws a frame anchored at its bottom-centre (feet). */
  drawFeet(key: string, x: number, y: number, flip = false, alpha = 1, tint?: string): void {
    const found = this.lookup(key);
    if (!found) return;
    this.draw(key, x - found.f[2] / 2, y - found.f[3], flip, alpha, tint);
  }

  private tints = new Map<string, HTMLCanvasElement>();

  /** The whole atlas recoloured to one colour, built once per colour on first use. */
  private tinted(color: string, aux = false): HTMLCanvasElement {
    const map = aux ? this.auxTints : this.tints;
    const base = aux ? this.auxAtlas! : this.atlas;
    let c = map.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = base instanceof HTMLImageElement ? base.naturalWidth || base.width : base.width;
      c.height = base instanceof HTMLImageElement ? base.naturalHeight || base.height : base.height;
      const g = c.getContext('2d')!;
      g.drawImage(base, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, c.width, c.height);
      map.set(color, c);
    }
    return c;
  }

  /** Warms the tint caches up front so the first hit of a fight does not stall. */
  prepareTints(colors: string[], aux = false): void {
    if (aux && !this.auxAtlas) return;
    for (const c of colors) this.tinted(c, aux);
  }

  glow(key: string, cx: number, cy: number, alpha: number): void {
    const found = this.lookup(key);
    if (!found) return;
    const { f, aux } = found;
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.drawImage(aux ? this.auxAtlas! : this.atlas, f[0], f[1], f[2], f[3], Math.round(cx - f[2] / 2), Math.round(cy - f[3] / 2), f[2], f[3]);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

// ── Particles ─────────────────────────────────────────────────────────────
export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  /** 0 ember (rises), 1 dust (falls), 2 firefly (wanders, blinks), 3 spark (drags to a stop), 4 debris (heavy, falls) */
  kind: 0 | 1 | 2 | 3 | 4;
}

export class Particles {
  private pool: Particle[] = [];
  private alive = 0;
  readonly cap: number;

  constructor(cap: number) {
    this.cap = cap;
    for (let i = 0; i < cap; i++) this.pool.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, color: '#fff', size: 1, kind: 0 });
  }

  emit(x: number, y: number, vx: number, vy: number, life: number, color: string, size = 1, kind: Particle['kind'] = 0): void {
    if (this.alive >= this.cap) return;
    const p = this.pool[this.alive++];
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.max = life;
    p.color = color;
    p.size = size;
    p.kind = kind;
  }

  update(dt: number, t: number): void {
    for (let i = 0; i < this.alive; i++) {
      const p = this.pool[i];
      p.life -= dt;
      if (p.life <= 0) {
        // Swap-remove keeps the live set packed at the front of the pool.
        this.alive--;
        const last = this.pool[this.alive];
        this.pool[this.alive] = p;
        this.pool[i] = last;
        i--;
        continue;
      }
      if (p.kind === 0) {
        p.vx += Math.sin(t * 3 + p.y * 0.1) * 6 * dt;
      } else if (p.kind === 1) {
        p.vy += 220 * dt;
      } else if (p.kind === 3) {
        const drag = Math.max(0, 1 - 7 * dt);
        p.vx *= drag;
        p.vy *= drag;
      } else if (p.kind === 4) {
        p.vy += 560 * dt;
      } else {
        p.vx += (Math.sin(t * 1.3 + p.x) * 8 - p.vx) * dt;
        p.vy += (Math.cos(t * 1.1 + p.y) * 6 - p.vy) * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, t: number): void {
    for (let i = 0; i < this.alive; i++) {
      const p = this.pool[i];
      const k = p.life / p.max;
      let a = p.kind === 2 ? (Math.sin(t * 4 + p.x * 0.7) * 0.5 + 0.5) * Math.min(1, k * 3) : p.kind === 3 ? k : Math.min(1, k * 2);
      if (a <= 0.02) continue;
      if (p.kind === 0) a *= 0.95;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  count(): number {
    return this.alive;
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}
