/**
 * What playing together looks like in the menus and beside the picture (T-180), the same for the story and the
 * Hearthwild: the list of who is here, and the pause menu's part with the code, a way to each friend and the invitation.
 */
import { esc } from '../systems/widgets.ts';

/** Each player's colour by slot: the name over their head and in the list. */
export const TINTS = ['#ffd27a', '#8fe0ff', '#b6f08a', '#ffa3c4'] as const;
export const tint = (slot: number): string => TINTS[slot] ?? TINTS[0];

/** A friend as the picture has them: `x` their middle and `y` the top of their head, in its own pixels. */
export interface Named { slot: number; name: string; health: number; x: number; y: number }
interface Label { readonly el: HTMLElement; readonly bar: HTMLElement; readonly name: string; n: number; w: number; h: number; hp: number; at: string; up: number; seen: boolean }

/**
 * The names and the health of friends over their heads. They lie over the picture instead of in it: a letter there would be
 * as large as the wanderers' own faces. Where friends stand close, their names stand one above the other.
 */
export class Names {
  private readonly canvas: HTMLCanvasElement;
  private el: HTMLElement | null = null;
  private readonly labels = new Map<number, Label>();
  private box = '';
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; }

  /** Once a picture, with everybody in it; `dim` is 0 where the picture has gone dark. */
  show(list: Named[], dim: number): void {
    if (!list.length && !this.labels.size) return;
    const { style, width } = this.canvas;
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.className = 'g-names';
      this.el.setAttribute('aria-hidden', 'true');
      this.canvas.after(this.el);
    }
    const box = style.width + style.height + style.transform;
    if (box !== this.box) { this.box = box; this.el.style.width = style.width; this.el.style.height = style.height; this.el.style.transform = style.transform; }
    const opacity = String(Math.round(dim * 20) / 20);
    if (this.el.style.opacity !== opacity) this.el.style.opacity = opacity;
    const scale = parseFloat(style.width) / width;
    const dpr = document.documentElement.hasAttribute('data-resolution') ? 1 : Math.min(window.devicePixelRatio || 1, 3);
    // Letters in whole pixels of the screen, about half as large as the picture's.
    const pixel = scale * dpr;
    const n = Math.max(pixel < 3 ? 1 : 2, Math.round(pixel / 2 - 0.1)) / dpr;
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    list.sort((p, q) => p.slot - q.slot);
    for (const q of list) {
      const l = this.label(q, n);
      const x = Math.round(q.x) * scale;
      const y = Math.round(q.y) * scale;
      let up = 0;
      for (const p of placed) if (Math.abs(p.x - x) < (p.w + l.w) / 2 + 3 * n && Math.abs(p.y - (y - up)) < l.h) up = y - p.y + l.h;
      placed.push({ x, y: y - up, w: l.w, h: l.h });
      l.up = l.seen ? l.up + (up - l.up) * 0.2 : up;
      if (Math.abs(l.up - up) < 0.5) l.up = up;
      l.seen = true;
      const at = `translate(${Math.round((x - l.w / 2) / n) * n}px, ${Math.round((y - l.up - l.h) / n) * n}px)`;
      if (at !== l.at) { l.at = at; l.el.style.transform = at; }
      const hp = Math.round(Math.max(0, Math.min(1, q.health)) * 26);
      if (hp !== l.hp) { l.hp = hp; l.bar.style.setProperty('--hp', String(hp)); l.bar.classList.toggle('is-low', hp < 9); }
    }
    for (const [slot, l] of this.labels) if (!list.some((q) => q.slot === slot)) { l.el.remove(); this.labels.delete(slot); }
  }
  private label(q: Named, n: number): Label {
    let l = this.labels.get(q.slot);
    if (l && l.name === q.name && l.n === n) return l;
    l?.el.remove();
    const el = document.createElement('div');
    el.style.setProperty('--who', tint(q.slot));
    el.style.setProperty('--n', `${n}px`);
    const b = document.createElement('b');
    b.textContent = q.name;
    const bar = document.createElement('i');
    el.append(b, bar);
    this.el!.append(el);
    l = { el, bar, name: q.name, n, w: el.offsetWidth, h: el.offsetHeight + 2 * n, hp: -1, at: '', up: 0, seen: false };
    this.labels.set(q.slot, l);
    return l;
  }
}

export interface PartyRow {
  slot: number;
  name: string;
  hp: number;
  max: number;
  /** Where they are, when it is not here. */
  place: string;
}

/** The list of who is here, and the code to read out to a friend. Touches the page only where something changed. */
export function paintParty(el: HTMLElement, code: string, rows: readonly PartyRow[]): void {
  const key = JSON.stringify([code, rows]);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const p = document.createElement('p');
  p.textContent = `Code ${code}`;
  el.replaceChildren(
    p,
    ...rows.map((r) => {
      const row = document.createElement('div');
      row.className = 'g-party-row';
      row.style.setProperty('--who', tint(r.slot));
      const b = document.createElement('b');
      b.textContent = r.name;
      const i = document.createElement('i');
      i.style.setProperty('--hp', String(r.max ? Math.max(0, Math.min(1, r.hp / r.max)) : 0));
      const small = document.createElement('small');
      small.textContent = r.place;
      row.append(b, i, small);
      return row;
    }),
  );
}

export interface CompanyMenu {
  /** null: nobody has been invited yet. */
  code: string | null;
  host: boolean;
  friends: readonly { slot: number; name: string }[];
  /** The last word on the invitation: that it is being made, or why it could not be. */
  says: string;
  busy: boolean;
  /** What is kept, and whose the world is. */
  keeps: string;
}

/** The pause menu's part. Buttons: data-invite, data-copy-code, data-go-to, data-uninvite. */
export function companyMenu(o: CompanyMenu): string {
  if (o.code === null)
    return `<div class="g-online"><p>Up to three friends can join you here.</p>
      <div class="g-actions"><button type="button" class="btn btn--sm" data-invite${o.busy ? ' disabled' : ''}>Invite friends</button></div>
      <p class="g-faint" role="status" data-invite-says>${esc(o.says || o.keeps)}</p></div>`;
  const go = o.friends.map((f) => `<button type="button" class="btn btn--sm" data-go-to="${f.slot}">Go to ${esc(f.name)}</button>`).join('');
  return `<div class="g-online"><p>Your friends’ code <strong>${esc(o.code)}</strong></p>
    <div class="g-actions"><button type="button" class="btn btn--sm" data-copy-code>Copy the code</button>${go}${o.host ? '<button type="button" class="btn btn--sm" data-uninvite>Play alone again</button>' : ''}</div>
    <p class="g-faint">The world goes on while this menu is open. ${esc(o.keeps)}</p></div>`;
}

/** Puts the code on the clipboard and says so on the button. */
export function copyCode(button: HTMLElement, code: string): void {
  const said = (text: string) => {
    const was = 'Copy the code';
    button.textContent = text;
    setTimeout(() => (button.textContent = was), 1600);
  };
  void (navigator.clipboard?.writeText(code) ?? Promise.reject(new Error('no clipboard'))).then(() => said('Copied'), () => said(`It is ${code}`));
}
