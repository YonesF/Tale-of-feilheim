/** Arrows and the pad's stick go to whatever lies in that direction (T-176). */
import { focusables } from '../../systems/widgets.ts';
export function toward(scope: HTMLElement, x: number, y: number, not?: HTMLElement | null): void {
  const list = focusables(scope).filter((el) => el !== not);
  const now = document.activeElement as HTMLElement;
  if (!list.includes(now)) { (scope.querySelector<HTMLElement>('[data-autofocus]') ?? list[0])?.focus(); return; }
  const a = now.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let best: HTMLElement | null = null;
  let d = Infinity;
  for (const el of list) {
    if (el === now) continue;
    const b = el.getBoundingClientRect();
    const cx = b.left + b.width / 2 - ax;
    const cy = b.top + b.height / 2 - ay;
    if (x ? cx * x <= Math.min(a.width, b.width) * 0.3 : cy * y <= Math.min(a.height, b.height) * 0.3) continue;
    const gap = x ? Math.max(0, x > 0 ? b.left - a.right : a.left - b.right) : Math.max(0, y > 0 ? b.top - a.bottom : a.top - b.bottom);
    const off = x ? Math.max(0, Math.abs(cy) - (a.height + b.height) / 2 + 4) : Math.max(0, Math.abs(cx) - (a.width + b.width) / 2 + 4);
    const k = gap + off * 3 + Math.abs(x ? cy : cx) * 0.2;
    if (k < d) { d = k; best = el; }
  }
  best?.focus();
  best?.scrollIntoView({ block: 'nearest' });
}
