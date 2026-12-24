/**
 * The pause menu (T-009, D-034): Resume · Settings · Controls · Return to title, as three views of
 * one panel. Esc (or Back) in Settings and Controls returns to the list; Esc on the list resumes.
 * The desktop game adds Quit to desktop (T-130).
 */
import { desktop } from '../../scripts/desktop.ts';
import {
  RESOLUTIONS,
  VOLUME_CHANNELS,
  updateSettings,
  type MotionMode,
  type SettingsV1,
  type VolumeChannel,
} from '../../scripts/settings.ts';
import { RESOLUTION_LABELS, ZOOM_LABELS, applyDisplayChange, fullscreenNote, screenOptions, type ScreenOptions } from '../../scripts/display.ts';
import { renderKeyEditor } from './key-editor.ts';
import { renderHelp } from './panels.ts';
import type { PromptDevice } from './prompts.ts';
import { choice, esc, menuList, slider, tabs, toggle, type WidgetChange } from './widgets.ts';

export type PauseView = 'main' | 'settings' | 'controls';

const VOLUME_LABELS: Record<VolumeChannel, string> = {
  master: 'Master volume',
  music: 'Music',
  effects: 'Effects',
  ambience: 'Ambience',
};

const head = (kicker: string, title: string) =>
  `<p class="kicker">${esc(kicker)}</p><h2 class="g-panel-title" id="g-panel-h">${esc(title)}</h2>`;
const back = '<div class="g-actions"><button type="button" class="btn btn--sm" data-pause="back">Back</button></div>';

/** The list. `focus` is the item to select: Resume on open, the item you came back from otherwise. */
/** `online`: the online test's own part of the menu (T-143); in it nothing is saved. */
export function renderPause(focus: string = 'resume', name?: string, online = ''): string {
  return `<div class="g-pause" data-pause-view="main" data-nav="menu">${head(name ?? 'The journey waits', 'Paused')}${menuList(
    'Pause menu',
    'data-pause',
    [
      { id: 'resume', label: 'Resume', sign: 'sword' },
      // The skill tree (T-076), also P and LS: the way in for touch players.
      { id: 'skills', label: 'Skills', sign: 'star' },
      { id: 'settings', label: 'Settings', sign: 'gear' },
      { id: 'controls', label: 'Controls', sign: 'cross' },
      { id: 'title', label: 'Return to title', sign: 'gate', grave: true },
      ...(desktop ? [{ id: 'quit', label: 'Quit to desktop', sign: 'moon', grave: true } as const] : []),
    ],
    focus,
  )}${online || '<p class="g-faint">Progress is saved as you play.</p>'}</div>`;
}

/**
 * `kicker`: "Paused" in the pause menu, the game's name on the title's main menu (T-047). `screen`: which of
 * Fullscreen and Resolution this page offers (T-083, D-061).
 */
export function renderSettings(
  s: Readonly<SettingsV1>,
  tab: 'sound' | 'display' | 'controls' = 'sound',
  kicker = 'Paused',
  screen: ScreenOptions = screenOptions(),
): string {
  const sound = VOLUME_CHANNELS.map((ch) => slider({ name: `volume.${ch}`, label: VOLUME_LABELS[ch], value: s.volume[ch] })).join('');
  const display =
    toggle({ name: 'screenShake', label: 'Screen shake', on: s.screenShake, note: 'Reduced motion also turns screen shake off.' }) +
    choice({
      name: 'motion',
      label: 'Reduced motion',
      value: s.motion,
      options: [
        { value: 'system', label: 'System' },
        { value: 'reduce', label: 'On' },
        { value: 'full', label: 'Off' },
      ],
      note: 'System follows your device setting.',
    }) +
    (screen.fullscreen === 'unavailable'
      ? ''
      : toggle({
          name: 'fullscreen',
          label: 'Fullscreen',
          on: screen.fullscreen !== 'off',
          disabled: screen.fullscreen === 'browser',
          note: fullscreenNote(screen.fullscreen) || undefined,
        })) +
    (screen.zooms && screen.zooms.length > 1
      ? choice({
          name: 'zoom',
          label: 'Camera zoom',
          // A step this screen does not have is the furthest one it has.
          value: screen.zooms.includes(s.zoom) ? s.zoom : screen.zooms[screen.zooms.length - 1]!,
          options: screen.zooms.map((z) => ({ value: z, label: ZOOM_LABELS[z] })),
          note: 'Further out shows more of the world. Small rooms stay close.',
        })
      : '') +
    (screen.resolution
      ? choice({
          name: 'resolution',
          label: 'Resolution',
          value: s.resolution,
          options: RESOLUTIONS.map((r) => ({ value: r, label: RESOLUTION_LABELS[r] })),
          note: 'Auto fills the window; a size is scaled to fit it.',
        })
      : '');
  return `<div class="g-pause" data-pause-view="settings" data-nav="menu">${head(kicker, 'Settings')}${tabs({
    name: 'settings',
    label: 'Settings',
    selected: tab,
    tabs: [
      { id: 'sound', label: 'Sound', sign: 'horn', html: `<div class="g-fields">${sound}<p class="g-faint">Master at 0 turns all sound off.</p></div>` },
      { id: 'display', label: 'Display', sign: 'eye', html: `<div class="g-fields g-fields--pairs">${display}</div>` },
      { id: 'controls', label: 'Controls', sign: 'cross', html: renderKeyEditor() },
    ],
  })}</div>${back}`;
}

/** The controls list from Help (H), with a way back to the pause menu. */
export function renderControls(device: PromptDevice): string {
  return `<div class="g-pause" data-pause-view="controls"><button type="button" class="btn btn--sm" data-pause="rebind">Change keyboard controls</button>${renderHelp(device)}</div>${back.replace('data-pause="back"', 'data-pause="back" data-autofocus')}`;
}

/** Stores a change made in Settings (Fullscreen is live, never stored). Unknown names and wrong types are ignored. */
export function applySettingChange(change: WidgetChange): void {
  const { name, value } = change;
  if (name.startsWith('volume.')) {
    const ch = name.slice('volume.'.length) as VolumeChannel;
    if (VOLUME_CHANNELS.includes(ch) && typeof value === 'number') updateSettings((d) => void (d.volume[ch] = value));
  } else if (name === 'screenShake' && typeof value === 'boolean') {
    updateSettings((d) => void (d.screenShake = value));
  } else if (name === 'motion' && (value === 'system' || value === 'reduce' || value === 'full')) {
    updateSettings((d) => void (d.motion = value as MotionMode));
  } else applyDisplayChange(change);
}
