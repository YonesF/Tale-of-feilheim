/**
 * Gamepad input (T-010, D-035). Every connected pad with the standard mapping is read through the
 * Gamepad API once per animation frame and merged into one state. Pads with another mapping are
 * ignored: their buttons have no agreed order.
 *
 * readPads(), PadReader and padActions() are pure, so tests/gamepad.test.ts drives them with plain
 * objects. usePads() is the browser half: one shared poller, whose frames go to the newest listener
 * only (the game over the title screen), so a press never reaches both.
 */
import { desktop, isAway } from '../../scripts/desktop.ts';
import type { Action } from './core.ts';

/** The standard mapping's buttons in index order, with Xbox names (https://w3c.github.io/gamepad/#remapping). */
export const PAD_BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'menu', 'ls', 'rs', 'up', 'down', 'left', 'right'] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];

/** Input tuning, not balance (so it lives here, not in src/game/data/). */
export const PAD = Object.freeze({
  /** Stick deflection under this, on each axis, counts as centred (worn sticks drift). */
  deadZone: 0.3,
  /** An analogue button (the triggers) counts as down from this value. */
  press: 0.5,
  /** In menus, a stick counts as a direction from this deflection on its main axis. */
  navStick: 0.5,
  /** Menu auto-repeat: the first repeat after a direction is held this long (s)… */
  repeatDelay: 0.4,
  /** …then one every this long (s). */
  repeatEvery: 0.12,
  /** The right stick scrolls a panel this fast at full deflection (CSS px per s). */
  scrollSpeed: 900,
});

/** What readPads() needs from a Gamepad (tests pass plain objects). */
export interface PadLike {
  readonly connected: boolean;
  readonly mapping: string;
  readonly buttons: ReadonlyArray<{ readonly pressed: boolean; readonly value: number }>;
  readonly axes: ReadonlyArray<number>;
}

/** The pads merged: the buttons held, and both sticks after the dead zone (each axis −1…1, y points down). */
export interface PadState {
  held: Set<PadButton>;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
}

/** An axis after the dead zone; anything that is not a number counts as centred. */
const axis = (v: number | undefined): number => (v !== undefined && Math.abs(v) >= PAD.deadZone ? Math.max(-1, Math.min(1, v)) : 0);

/** Merges every connected pad with the standard mapping; null when there is none. */
export function readPads(pads: ReadonlyArray<PadLike | null | undefined>): PadState | null {
  let s: PadState | null = null;
  for (const p of pads) {
    if (!p?.connected || p.mapping !== 'standard') continue;
    const st: PadState = (s ??= { held: new Set(), lx: 0, ly: 0, rx: 0, ry: 0 });
    p.buttons.forEach((b, i) => {
      // Triggers are analogue and count from PAD.press; a button that reports no value counts by `pressed`.
      const name = PAD_BUTTONS[i];
      if (name && (b.value > 0 ? b.value >= PAD.press : b.pressed)) st.held.add(name);
    });
    // With two pads in use, the stronger deflection wins.
    const pick = (cur: number, v: number | undefined) => (Math.abs(axis(v)) > Math.abs(cur) ? axis(v) : cur);
    st.lx = pick(st.lx, p.axes[0]);
    st.ly = pick(st.ly, p.axes[1]);
    st.rx = pick(st.rx, p.axes[2]);
    st.ry = pick(st.ry, p.axes[3]);
  }
  return s;
}

export type NavDir = 'up' | 'down' | 'left' | 'right';

/** One frame of pad input. */
export interface PadFrame {
  state: PadState;
  /** Buttons that went down since the last frame. */
  pressed: Set<PadButton>;
  /** A move in a menu: on the frame a direction starts, then by auto-repeat while it is held. */
  nav: NavDir | null;
  /** A press, or a stick leaving the centre: prompts switch to the pad's buttons. */
  used: boolean;
  /** Seconds since the last frame (at most 0.1), for scrolling. */
  dt: number;
}

/** The menu direction: the d-pad first, else the left stick's main axis. */
function navOf(s: PadState): NavDir | null {
  const h = s.held;
  if (h.has('up') !== h.has('down')) return h.has('up') ? 'up' : 'down';
  if (h.has('left') !== h.has('right')) return h.has('left') ? 'left' : 'right';
  const ax = Math.abs(s.lx);
  const ay = Math.abs(s.ly);
  if (Math.max(ax, ay) < PAD.navStick) return null;
  return ay >= ax ? (s.ly < 0 ? 'up' : 'down') : s.lx < 0 ? 'left' : 'right';
}

/** Turns pad states into frames: press edges, menu moves with auto-repeat, and use. */
export class PadReader {
  private prev = new Set<PadButton>();
  private dir: NavDir | null = null;
  private nextRepeat = Infinity;
  private centred = true;
  private last: number | null = null;

  /** `now` is in seconds. */
  next(s: PadState, now: number): PadFrame {
    const pressed = new Set<PadButton>();
    for (const b of s.held) if (!this.prev.has(b)) pressed.add(b);
    this.prev = new Set(s.held);
    let nav: NavDir | null = null;
    const dir = navOf(s);
    if (dir !== this.dir) {
      this.dir = dir;
      nav = dir;
      this.nextRepeat = now + PAD.repeatDelay;
    } else if (dir && now >= this.nextRepeat) {
      nav = dir;
      this.nextRepeat = now + PAD.repeatEvery;
    }
    const centred = s.lx === 0 && s.ly === 0 && s.rx === 0 && s.ry === 0;
    const used = pressed.size > 0 || (this.centred && !centred);
    this.centred = centred;
    const dt = this.last === null ? 0 : Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    return { state: s, pressed, nav, used, dt };
  }

  /** Forgets everything (the pads went away), so the next state starts afresh. */
  reset(): void {
    this.prev = new Set();
    this.dir = null;
    this.nextRepeat = Infinity;
    this.centred = true;
    this.last = null;
  }
}

/**
 * What each button does in play (D-035): X, A and B sit like J, K and L; RT also dashes; LB casts slot 1 (T-048) and RB
 * slot 2 (T-077; it was a second dash). Pressing the right stick opens the equipment screen, or the bag in the
 * Hearthwild, where LT also uses what is held and the D-pad's ↑ and ↓ step through the hotbar (D-148).
 */
export const PAD_ACTIONS: Readonly<Partial<Record<PadButton, Action>>> = Object.freeze({
  a: 'jump',
  b: 'dash',
  x: 'attack',
  y: 'interact',
  rb: 'skill2',
  rt: 'dash',
  lb: 'skill',
  lt: 'use',
  up: 'slotPrev',
  down: 'slotNext',
  rs: 'bag',
  // The left stick's click opens the skill tree (T-076).
  ls: 'tree',
  view: 'map',
  left: 'left',
  right: 'right',
});

/** The actions a frame holds and presses in play: the buttons above, and walking on the left stick. */
export function padActions(f: Pick<PadFrame, 'state' | 'pressed'>): { held: Set<Action>; pressed: Action[] } {
  const held = new Set<Action>();
  for (const b of f.state.held) {
    const a = PAD_ACTIONS[b];
    if (a) held.add(a);
  }
  if (f.state.lx < 0) held.add('left');
  else if (f.state.lx > 0) held.add('right');
  // The stick pulled well down: with Jump it drops you through a ledge (T-153).
  if (f.state.ly > 0.6 && f.state.ly > Math.abs(f.state.lx)) held.add('down');
  const pressed: Action[] = [];
  for (const b of f.pressed) {
    const a = PAD_ACTIONS[b];
    if (a && !pressed.includes(a)) pressed.push(a);
  }
  return { held, pressed };
}

// ── The browser half ──────────────────────────────────────────────────────
interface PadListener {
  frame: (f: PadFrame) => void;
  lost: () => void;
}
const listeners: PadListener[] = [];
const reader = new PadReader();
let raf = 0;
let live = false;
let watching = false;
/** How long the desktop game stays deaf to the pads once its window is back in front (ms). */
const COMING_BACK = 250;
let deafUntil = 0;
/** Whether the window has come back since the pads were last read. No frame runs out of sight, so nothing was read there. */
let returned = false;

/**
 * Hands every pad frame to `frame` until `signal` aborts, and calls `lost` when the last pad goes
 * away. Only the newest listener hears the pads. Polling runs only while a pad is connected; it
 * starts on 'gamepadconnected', and at once when a pad is already there.
 */
export function usePads(signal: AbortSignal, frame: (f: PadFrame) => void, lost: () => void = () => undefined): void {
  if (signal.aborted) return;
  const l: PadListener = { frame, lost };
  listeners.push(l);
  signal.addEventListener(
    'abort',
    () => {
      const i = listeners.indexOf(l);
      if (i >= 0) listeners.splice(i, 1);
    },
    { once: true },
  );
  if (!watching) {
    watching = true;
    window.addEventListener('gamepadconnected', wake);
    if (desktop) {
      const back = () => (returned = live);
      window.addEventListener('focus', back);
      document.addEventListener('visibilitychange', back);
    }
  }
  wake();
}

function wake(): void {
  if (!raf && listeners.length > 0) raf = requestAnimationFrame(poll);
}

/** The pads now; none where the page may not read them (an insecure page, or a frame not allowed to). */
function connected(): PadState | null {
  try {
    return readPads(navigator.getGamepads?.() ?? []);
  } catch {
    return null;
  }
}

function poll(now: number): void {
  raf = 0;
  const top = listeners[listeners.length - 1];
  if (!top) return;
  const s = connected();
  if (!s) {
    // The last pad went away: let the listener know, then wait for the next one to connect.
    if (live) {
      live = false;
      reader.reset();
      top.lost();
    }
    return;
  }
  // Another window is in front of the desktop game, or was until now, and the pad is meant for that one. The reader
  // follows it all the same, so a button still held on the way back is not a new press.
  if (isAway() || returned) deafUntil = now + COMING_BACK;
  returned = false;
  live = true;
  const f = reader.next(s, now / 1000);
  if (now < deafUntil) return wake();
  // A listener that throws must not stop the pads for good (a key handler that throws does not stop the keys).
  try {
    top.frame(f);
  } finally {
    wake();
  }
}
