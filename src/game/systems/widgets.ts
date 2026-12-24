/**
 * Small menu components (T-009, TD-010): a menu list, a slider, a switch, a choice (radio group)
 * and tabs, plus focus navigation. Each renders as an HTML string like the panels do (text goes
 * through esc()). GameUI installs one set of delegated listeners for all of them (wireWidgets).
 *
 * Focus navigation, inside a view marked data-nav="menu":
 * - ArrowUp / ArrowDown move focus to the previous or next control, wrapping (moveFocus).
 * - ArrowLeft / ArrowRight change the focused control: a slider by one step, a switch on or off,
 *   a choice or tab to its neighbour (stepControl). Sliders keep their own Left/Right/Home/End/PageUp/PageDown.
 * - Enter and Space press buttons, as everywhere.
 * T-010's gamepad drives the same functions: the d-pad calls moveFocus() and stepControl(),
 * the shoulder buttons stepTabs().
 *
 * A change is announced with a bubbling 'g-change' event: detail = { name, value }.
 */

import type { KitSign } from '../../generated/ui-icons.ts';

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A sign of the interface's kit (T-174), painted beside or in place of a word. */
export const sign = (name: KitSign, cls = ''): string => `<svg class="ks${cls && ` ${cls}`}" viewBox="0 0 11 11" aria-hidden="true"><use href="#ks-${name}"></use></svg>`;

/** What a cap may say: a letter or a sign, the pad's and the mouse's names, and the keyboard's longer keys. */
const KEY_NAME = /^(?:\S{1,3}|\d–\d|Space|Enter|Shift|Ctrl|Control|Tab|Home|End|Insert|Delete|Backspace|Caps ?Lock|(?:Page|Num|Left|Right|Numpad) \S+|D-pad|Stick down|View|Menu|Jump|Strike|Dash|Skill|Act|Tap)$/;
/** The name of a control with each key on a cap ("A / D or ← / →"). What is not a key stays plain, and the words are the same. */
export function keycaps(text: string): string {
  return text.split(/( \/ |, or |, | or | with | and | \+ | · |(?<=^\S|\s\S) (?=\S(?:\s|$)))/)
    .map((part, i) => (i % 2 ? esc(part) : KEY_NAME.test(part) ? `<kbd class="kit-key">${esc(part)}</kbd>` : esc(part))).join('');
}
/** The hint bar's line, "KEY — Action · Name" once or more: caps, what they do, and whom it is about. */
export function hintLine(text: string): string {
  return text.split(' · ').map((part) => {
    const at = part.indexOf(' — ');
    return at < 0 ? `<span class="g-hint-name">${esc(part)}</span>` : `<span class="g-hint-do">${keycaps(part.slice(0, at))}<i> — </i><b>${esc(part.slice(at + 3))}</b></span>`;
  }).join('<i> · </i>');
}

export interface WidgetChange {
  name: string;
  value: number | boolean | string;
}

const FOCUSABLE = 'button, a[href], summary, input, select, textarea, [tabindex]';

/** The controls that Tab and the arrows can reach: rendered, enabled and not tabindex="-1". */
export function focusables(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.tabIndex >= 0 && el.getAttribute('tabindex') !== '-1' && !el.closest('[hidden], [inert]') && !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0,
  );
}

/** Moves focus to the previous (-1) or next (+1) control in `scope`, wrapping. Returns the new focus. */
export function moveFocus(scope: ParentNode, dir: 1 | -1, skip = ''): HTMLElement | null {
  const items = focusables(scope).filter((el) => !skip || !el.matches(skip));
  if (!items.length) return null;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = items[at < 0 ? (dir > 0 ? 0 : items.length - 1) : (at + dir + items.length) % items.length];
  next.focus();
  return next;
}

function emit(el: HTMLElement, name: string, value: WidgetChange['value']): void {
  el.dispatchEvent(new CustomEvent<WidgetChange>('g-change', { bubbles: true, detail: { name, value } }));
}

// ── Menu list ───────────────────────────────────────────────────────────
export interface MenuItem {
  id: string;
  label: string;
  /** The sign on its plate. */
  sign: KitSign;
  /** It ends or undoes something: its plate is the dark one. */
  grave?: boolean;
}

/** A vertical list of buttons. Each button carries `${attr}="${id}"`; `focus` gets data-autofocus. */
export function menuList(label: string, attr: string, items: MenuItem[], focus?: string): string {
  return `<ul class="g-menu" aria-label="${esc(label)}">${items
    .map((it) => `<li><button type="button" class="btn g-menu-item${it.grave ? ' btn--danger' : ''}" ${attr}="${esc(it.id)}"${it.id === focus ? ' data-autofocus' : ''}>${sign(it.sign, 'g-menu-sign')}<span>${esc(it.label)}</span></button></li>`)
    .join('')}</ul>`;
}

// ── Slider ──────────────────────────────────────────────────────────────
export function slider(o: { name: string; label: string; value: number; min?: number; max?: number; step?: number }): string {
  const id = `g-w-${o.name.replace(/\W/g, '-')}`;
  const { min = 0, max = 100, step = 5 } = o;
  return `<div class="g-field g-slider">
    <label class="g-field-label" for="${id}">${esc(o.label)}</label>
    <input type="range" id="${id}" data-setting="${esc(o.name)}" min="${min}" max="${max}" step="${step}" value="${o.value}" aria-valuetext="${o.value}%" style="--p:${(o.value - min) / (max - min)}" />
    <output class="g-slider-value" for="${id}" aria-hidden="true">${o.value}%</output>
  </div>`;
}

// ── Switch ──────────────────────────────────────────────────────────────
/** `disabled`: shown but not changeable (aria-disabled), as Fullscreen while the browser's own F11 fullscreen is on. */
export function toggle(o: { name: string; label: string; on: boolean; note?: string; disabled?: boolean }): string {
  const id = `g-w-${o.name.replace(/\W/g, '-')}`;
  return `<div class="g-field">
    <span class="g-field-label" id="${id}-l">${esc(o.label)}</span>
    <button type="button" class="btn btn--sm g-switch" role="switch" aria-checked="${o.on}" aria-labelledby="${id}-l"${o.disabled ? ' aria-disabled="true"' : ''} data-setting="${esc(o.name)}"><span class="g-switch-text">${o.on ? 'On' : 'Off'}</span></button>
    ${o.note ? `<p class="g-faint g-field-note">${esc(o.note)}</p>` : ''}
  </div>`;
}

// ── Choice (radio group) ────────────────────────────────────────────────
export function choice(o: { name: string; label: string; value: string; options: Array<{ value: string; label: string }>; note?: string }): string {
  const id = `g-w-${o.name.replace(/\W/g, '-')}`;
  return `<div class="g-field">
    <span class="g-field-label" id="${id}-l">${esc(o.label)}</span>
    <div class="g-choice" role="radiogroup" aria-labelledby="${id}-l" data-setting="${esc(o.name)}">${o.options
      .map((op) => {
        const on = op.value === o.value;
        return `<button type="button" class="btn btn--sm" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" data-value="${esc(op.value)}">${esc(op.label)}</button>`;
      })
      .join('')}</div>
    ${o.note ? `<p class="g-faint g-field-note">${esc(o.note)}</p>` : ''}
  </div>`;
}

// ── Tabs ────────────────────────────────────────────────────────────────
export function tabs(o: { name: string; label: string; selected: string; tabs: Array<{ id: string; label: string; html: string; sign?: KitSign }> }): string {
  const id = (t: string, kind: string) => `g-w-${o.name}-${kind}-${t}`;
  return `<div class="g-tabs" data-tabs="${esc(o.name)}">
    <div class="g-tablist" role="tablist" aria-label="${esc(o.label)}">${o.tabs
      .map((t) => {
        const on = t.id === o.selected;
        return `<button type="button" class="btn btn--sm g-tab" role="tab" id="${id(t.id, 'tab')}" aria-controls="${id(t.id, 'panel')}" aria-selected="${on}" tabindex="${on ? 0 : -1}" data-tab="${esc(t.id)}"${on ? ' data-autofocus' : ''}>${t.sign ? sign(t.sign) : ''}${esc(t.label)}</button>`;
      })
      .join('')}</div>
    ${o.tabs
      .map((t) => `<div class="g-tabpanel" role="tabpanel" id="${id(t.id, 'panel')}" aria-labelledby="${id(t.id, 'tab')}"${t.id === o.selected ? '' : ' hidden'}>${t.html}</div>`)
      .join('')}
  </div>`;
}

function selectTab(tab: HTMLElement): void {
  const list = tab.closest('[role="tablist"]');
  const box = tab.closest<HTMLElement>('[data-tabs]');
  if (!list || !box) return;
  for (const t of list.querySelectorAll<HTMLElement>('[role="tab"]')) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    const panel = box.querySelector<HTMLElement>(`#${CSS.escape(t.getAttribute('aria-controls') ?? '')}`);
    if (panel) panel.hidden = !on;
  }
  tab.focus();
  emit(tab, `tab:${box.dataset.tabs}`, tab.dataset.tab ?? '');
}

/** Selects the previous (-1) or next (+1) tab of the first tab list in `scope` (shoulder buttons). */
export function stepTabs(scope: ParentNode, dir: 1 | -1): void {
  const all = [...scope.querySelectorAll<HTMLElement>('[role="tablist"] [role="tab"]')];
  const at = all.findIndex((t) => t.getAttribute('aria-selected') === 'true');
  if (all.length) selectTab(all[(at + dir + all.length) % all.length]);
}

function selectRadio(radio: HTMLElement): void {
  const group = radio.closest<HTMLElement>('[role="radiogroup"]');
  if (!group) return;
  for (const r of group.querySelectorAll<HTMLElement>('[role="radio"]')) {
    const on = r === radio;
    r.setAttribute('aria-checked', String(on));
    r.tabIndex = on ? 0 : -1;
  }
  radio.focus();
  emit(group, group.dataset.setting ?? '', radio.dataset.value ?? '');
}

function setSwitch(sw: HTMLElement, on: boolean): void {
  sw.setAttribute('aria-checked', String(on));
  const text = sw.querySelector('.g-switch-text');
  if (text) text.textContent = on ? 'On' : 'Off';
  emit(sw, sw.dataset.setting ?? '', on);
}

/** Changes the control `el` by one step (-1 or +1). Returns false when `el` is not a changeable control. */
export function stepControl(el: HTMLElement, dir: 1 | -1): boolean {
  if (el instanceof HTMLInputElement && el.type === 'range') {
    if (dir > 0) el.stepUp();
    else el.stepDown();
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  if (el.getAttribute('role') === 'switch') {
    if (el.getAttribute('aria-disabled') !== 'true') setSwitch(el, dir > 0);
    return true;
  }
  const own = el.getAttribute('role');
  if (own === 'radio' || own === 'tab') {
    const group = el.closest(own === 'radio' ? '[role="radiogroup"]' : '[role="tablist"]');
    // A locked option (aria-disabled) is stepped over.
    const items = [...(group?.querySelectorAll<HTMLElement>(`[role="${own}"]`) ?? [])].filter(
      (i) => i === el || i.getAttribute('aria-disabled') !== 'true',
    );
    const next = items[(items.indexOf(el) + dir + items.length) % items.length];
    if (next && own === 'radio') selectRadio(next);
    else if (next) selectTab(next);
    return true;
  }
  return false;
}

/**
 * The delegated listeners for every widget under `root`, installed once (GameUI). `navScope`
 * returns the element whose controls ArrowUp/ArrowDown walk, or null where the arrows should
 * keep their native job (scrolling a text panel).
 */
export function wireWidgets(root: HTMLElement, signal: AbortSignal, navScope: (from: HTMLElement) => HTMLElement | null, skip = ''): void {
  root.addEventListener(
    'click',
    (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[role="switch"], [role="radio"], [role="tab"]');
      if (!t || !root.contains(t) || t.getAttribute('aria-disabled') === 'true') return;
      const role = t.getAttribute('role');
      if (role === 'switch') setSwitch(t, t.getAttribute('aria-checked') !== 'true');
      else if (role === 'radio') selectRadio(t);
      else selectTab(t);
    },
    { signal },
  );
  root.addEventListener(
    'input',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) || el.type !== 'range') return;
      const value = Number(el.value);
      el.setAttribute('aria-valuetext', `${value}%`);
      el.style.setProperty('--p', String((value - Number(el.min)) / (Number(el.max) - Number(el.min))));
      const out = el.parentElement?.querySelector('output');
      if (out) out.textContent = `${value}%`;
      emit(el, el.dataset.setting ?? '', value);
    },
    { signal },
  );
  root.addEventListener(
    'keydown',
    (e) => {
      const el = e.target as HTMLElement;
      const scope = navScope(el);
      if (!scope || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        moveFocus(scope, e.key === 'ArrowDown' ? 1 : -1, skip);
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(el instanceof HTMLInputElement)) {
        // Sliders change on their own (native keys); everything else steps here.
        if (stepControl(el, e.key === 'ArrowRight' ? 1 : -1)) e.preventDefault();
      }
    },
    { signal },
  );
}
