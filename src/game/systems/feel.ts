/**
 * What a press feels like (T-175, D-144): the quiet voices of the menus, and the small motions that answer a hand.
 *
 * One press has one voice: the sound of what it did (scripts/sound.ts lets the most telling of a moment's sounds
 * speak and keeps the others quiet). Moving about is heard only from keys and pads, where the eye may be elsewhere; a
 * mouse gliding over a list is silent. Nothing here waits: every motion plays over a control that already works.
 */
import { sfx } from '../../scripts/sound.ts';
import type { WidgetChange } from './widgets.ts';

/** Plays a one-shot CSS animation again from its start. */
export function replay(el: Element, cls: string): void {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

/** It will not: a low knock, and the control shakes its head. */
export function refuse(el?: Element | null): void {
  sfx('deny');
  if (el) replay(el, 'is-refused');
}

const LOCKED = '[aria-disabled="true"]';

/** Installed once for a screen and everything opened inside it. */
export function voiceMenus(root: HTMLElement, signal?: AbortSignal): void {
  root.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (el.matches('button, a, input, summary, [tabindex="0"]') && (el.matches(':focus-visible') || document.documentElement.hasAttribute('data-pad'))) sfx('move');
  }, { signal });
  root.addEventListener('g-change', (e) => {
    const { name, value } = (e as CustomEvent<WidgetChange>).detail;
    sfx(name.startsWith('tab:') ? 'turn' : typeof value === 'boolean' ? 'bolt' : typeof value === 'number' ? 'notch' : 'select');
  }, { signal });
  root.addEventListener('click', (e) => {
    const el = (e.target as Element).closest('button, [role="radio"], [role="switch"]');
    if (el?.matches(LOCKED)) refuse(el);
  }, { signal });
}
