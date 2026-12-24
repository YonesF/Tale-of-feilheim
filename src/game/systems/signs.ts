/** The interface's own icons (T-175): abilities, relics, blessings, souls, and the emblems of empty sockets. */
import { SIGNS } from '../../generated/signs.ts';

export type SignKey = (typeof SIGNS)['keys'][number];
const AT = new Map<string, number>(SIGNS.keys.map((key, i) => [key, i]));

/** A sign as inline style: 24 cells wide, or 16 from the small sheet. */
export function signStyle(key: string, small = false): string {
  const i = AT.get(key);
  if (i === undefined) return '';
  const { url, w, cell } = small ? SIGNS.small : SIGNS, s = cell * 2;
  return `width:${s}px;height:${s}px;background-image:url("${url}");background-position:${-(i % SIGNS.cols) * s}px ${-Math.floor(i / SIGNS.cols) * s}px;background-size:${w * 2}px auto`;
}
export function signIcon(key: string, small = false, cls = ''): string {
  return `<i class="g-sign${cls && ` ${cls}`}" aria-hidden="true" style='${signStyle(key, small)}'></i>`;
}
/** The same as an element, for what is built without markup. */
export function signEl(key: string, small = false, cls = ''): HTMLElement {
  const el = document.createElement('i');
  el.className = `g-sign${cls && ` ${cls}`}`;
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = signStyle(key, small);
  return el;
}
