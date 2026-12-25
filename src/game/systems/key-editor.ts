import { allowedKey, changedKey, KEY_ROWS, keyLabel, keyNames, keyOwner, resetKeys, rows, setKey, slots } from '../engine/keybinds.ts';
import { sfx } from '../../scripts/sound.ts';
import { refuse } from './feel.ts';

const hint = 'Select a key, then press its replacement. Esc cancels.';
const title = (i: number) => {
  const { row, index } = slots[i];
  return row === 'hotbar' ? 'Hotbar ' + (index + 1) : KEY_ROWS[row][0];
};
const label = (i: number) => keyNames(slots[i].row)[slots[i].index];

export function renderKeyEditor(): string {
  const body = rows.map(row => {
    const buttons = slots.map((slot, i) => slot.row !== row ? '' :
      `<button type="button" class="g-bind" data-bind="${i}" aria-label="${title(i)} · ${label(i)}"${changedKey(i) ? ' data-custom' : ''}>${
        row === 'hotbar' ? '<small>' + (slot.index + 1) + '</small>' : ''
      }<span>${label(i)}</span></button>`).join('');
    return `<div class="g-bind-row${row === 'hotbar' ? ' g-bind-hotbar' : ''}"><span>${KEY_ROWS[row][0]}</span><div>${buttons}</div></div>`;
  }).join('');
  return `<section class="g-bindings" aria-label="Keyboard controls">
    <div class="g-bind-head"><strong>Keyboard</strong><button type="button" class="btn btn--sm" data-reset-keys>Restore defaults</button></div>
    <p role="status" class="g-bind-status">${hint}</p>${body}
    <p class="g-faint">Left click to strike. In the Hearthwild, right click uses what you hold. Esc always pauses or goes back.</p>
  </section>`;
}

/** Capture only while the focused key is armed. Replacing or closing a panel ends capture. */
export function wireKeyEditor(root: HTMLElement, signal: AbortSignal) {
  let pending = '';
  const status = (el: HTMLElement, text: string) => {
    el.closest('.g-bindings')!.querySelector('.g-bind-status')!.textContent = text;
  };
  function finish(button: HTMLElement, message: string) {
    pending = '';
    delete button.dataset.listening;
    const box = button.closest('.g-bindings')!;
    box.querySelectorAll<HTMLElement>('[data-bind]').forEach(el => {
      const i = Number(el.dataset.bind);
      el.querySelector('span')!.textContent = label(i);
      el.setAttribute('aria-label', title(i) + ' · ' + label(i));
      el.toggleAttribute('data-custom', changedKey(i));
    });
    box.querySelector('[data-reset-keys]')!.textContent = 'Restore defaults';
    status(button, message);
  }
  root.addEventListener('click', e => {
    const button = (e.target as Element).closest<HTMLElement>('[data-bind],[data-reset-keys]');
    if (!button) return;
    button.focus({ preventScroll: true });
    if (button.hasAttribute('data-reset-keys')) {
      if (button.hasAttribute('data-listening')) {
        resetKeys();
        finish(button, 'Default keyboard controls restored.');
        sfx('bolt');
      } else {
        button.dataset.listening = '';
        button.textContent = 'Confirm reset';
        status(button, 'Reset all keyboard controls? Select again to confirm.');
        sfx('select');
      }
    } else if (button.hasAttribute('data-listening')) finish(button, hint);
    else {
      pending = '';
      button.dataset.listening = '';
      button.querySelector('span')!.textContent = '…';
      status(button, title(Number(button.dataset.bind)) + ' · Press a key or Esc to cancel.');
      sfx('select');
    }
  }, { signal });
  root.addEventListener('focusout', e => {
    const button = e.target as HTMLElement;
    if (button.matches('.g-bindings [data-listening]')) finish(button, hint);
  }, { signal });
  window.addEventListener('keydown', e => {
    const button = document.activeElement;
    if (!(button instanceof HTMLElement) || !button.hasAttribute('data-listening') || !root.contains(button)) return;
    if (e.key === 'Tab') return;
    if (button.hasAttribute('data-reset-keys') && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.key === 'Escape') return finish(button, hint);
    if (!allowedKey(e.code) || e.altKey || e.metaKey || e.ctrlKey) {
      pending = '';
      refuse(button);
      return status(button, 'Choose a single gameplay key. Esc cancels.');
    }
    const i = Number(button.dataset.bind);
    if (!setKey(i, e.code, pending === e.code)) {
      pending = e.code;
      refuse(button);
      return status(button, keyLabel(e.code) + ' belongs to ' + title(keyOwner(e.code)) + '. Press again to swap with ' + label(i) + '.');
    }
    finish(button, title(i) + ' · ' + label(i) + ' assigned.');
    sfx('bolt');
  }, { capture: true, signal });
}
