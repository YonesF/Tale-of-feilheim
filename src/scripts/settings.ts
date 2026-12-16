/**
 * Player settings (T-009, D-034): the four volumes, screen shake, the reduced motion override and the
 * resolution (T-083, D-061).
 * Stored as JSON under yf:settings, apart from the adventure save. Everything above "The live
 * settings of this page" is pure, so Node tests import it without a browser.
 */
import { store } from './storage.ts';

export type MotionMode = 'system' | 'reduce' | 'full';
export type VolumeChannel = 'master' | 'music' | 'effects' | 'ambience';
/** 'auto' fills the window; a size is the game's frame in screen pixels, scaled to fit (T-083, src/scripts/display.ts). */
export type Resolution = 'auto' | '1280x720' | '1600x900' | '1920x1080';
export const RESOLUTIONS: readonly Resolution[] = ['auto', '1280x720', '1600x900', '1920x1080'];

/** How far out the camera stands (T-147, src/game/engine/view.ts). */
export type Zoom = 'normal' | 'far' | 'farthest';
export const ZOOMS: readonly Zoom[] = ['normal', 'far', 'farthest'];

export interface SettingsV1 {
  version: 1;
  /** Whole percent, 0–100. Master 0 is mute: nothing is synthesised. */
  volume: Record<VolumeChannel, number>;
  screenShake: boolean;
  motion: MotionMode;
  /** Added by T-083 within version 1: settings stored before it simply lack it and read as 'auto'. */
  resolution: Resolution;
  /** Added by T-147 within version 1: settings stored before it read as 'normal'. */
  zoom: Zoom;
}

/** The storage this module needs; `store` from storage.ts in the game, a Map in tests. */
export interface KeyValueStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export const SETTINGS_KEY = 'settings';
/**
 * The old mute flag. 'off' is still honoured as a mute request (CLAUDE.md rule 11): it sets
 * master to 0 and is then removed. Any other value is just removed.
 */
export const LEGACY_SOUND_KEY = 'sound';
export const VOLUME_CHANNELS: readonly VolumeChannel[] = ['master', 'music', 'effects', 'ambience'];

export function defaultSettings(): SettingsV1 {
  return {
    version: 1,
    volume: { master: 100, music: 100, effects: 100, ambience: 100 },
    screenShake: true,
    motion: 'system',
    resolution: 'auto',
    zoom: 'normal',
  };
}

const percent = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : fallback;

/**
 * Reads stored settings field by field: anything missing or invalid falls back to its default.
 * `writable` is false only for settings written by a newer build, which this build leaves alone.
 */
export function parseSettings(raw: string | null): { settings: SettingsV1; writable: boolean } {
  const d = defaultSettings();
  if (raw === null) return { settings: d, writable: true };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { settings: d, writable: true };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { settings: d, writable: true };
  const r = parsed as Record<string, unknown>;
  if (typeof r.version === 'number' && r.version > 1) return { settings: d, writable: false };
  const vol = (r.volume && typeof r.volume === 'object' ? r.volume : {}) as Record<string, unknown>;
  return {
    settings: {
      version: 1,
      volume: {
        master: percent(vol.master, d.volume.master),
        music: percent(vol.music, d.volume.music),
        effects: percent(vol.effects, d.volume.effects),
        ambience: percent(vol.ambience, d.volume.ambience),
      },
      screenShake: typeof r.screenShake === 'boolean' ? r.screenShake : d.screenShake,
      motion: r.motion === 'system' || r.motion === 'reduce' || r.motion === 'full' ? r.motion : d.motion,
      resolution: RESOLUTIONS.includes(r.resolution as Resolution) ? (r.resolution as Resolution) : d.resolution,
      zoom: ZOOMS.includes(r.zoom as Zoom) ? (r.zoom as Zoom) : d.zoom,
    },
    writable: true,
  };
}

/** Loads settings and applies a pending mute request from the old yf:sound key (see LEGACY_SOUND_KEY). */
export function loadSettings(kv: KeyValueStore): { settings: SettingsV1; writable: boolean } {
  const result = parseSettings(kv.get(SETTINGS_KEY));
  const legacy = kv.get(LEGACY_SOUND_KEY);
  if (legacy === 'off') result.settings.volume.master = 0;
  if (legacy !== null && result.writable) {
    kv.set(SETTINGS_KEY, JSON.stringify(result.settings));
    kv.remove(LEGACY_SOUND_KEY);
  }
  return result;
}

// ── The live settings of this page ─────────────────────────────────────
type Listener = (next: Readonly<SettingsV1>, prev: Readonly<SettingsV1>) => void;
let current: SettingsV1 | null = null;
let writable = true;
const listeners = new Set<Listener>();

export function getSettings(): Readonly<SettingsV1> {
  if (!current) ({ settings: current, writable } = loadSettings(store));
  return current;
}

/** Applies a change, clamps it, stores it (unless a newer build owns the key) and tells the listeners. */
export function updateSettings(change: (draft: SettingsV1) => void): void {
  const prev = getSettings();
  const draft = structuredClone(prev) as SettingsV1;
  change(draft);
  const next = parseSettings(JSON.stringify(draft)).settings;
  current = next;
  if (writable) store.set(SETTINGS_KEY, JSON.stringify(next));
  listeners.forEach((fn) => fn(next, prev));
}

export function onSettingsChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let motionQuery: MediaQueryList | null = null;

/** True when motion should be reduced: the override, or the system setting while the override is 'system'. */
export function reducedMotion(): boolean {
  const mode = getSettings().motion;
  if (mode !== 'system') return mode === 'reduce';
  motionQuery ??= typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  return Boolean(motionQuery?.matches);
}

/** Screen shake runs only while it is switched on and motion is not reduced (R-V4). */
export function shakeAllowed(): boolean {
  return getSettings().screenShake && !reducedMotion();
}

/** The CSS hook: <html data-motion="reduce|full"> while the player overrides the system setting. */
export function applyMotionAttribute(root: HTMLElement = document.documentElement): void {
  const mode = getSettings().motion;
  if (mode === 'system') delete root.dataset.motion;
  else root.dataset.motion = mode;
}
