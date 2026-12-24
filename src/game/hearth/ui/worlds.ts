/** The list of worlds (T-176): made here, opened, put aside in a file, taken back from one, and let go of. */
import { MODES, type Mode } from '../data/balance.ts';
import { nameFrom } from '../gen/sites.ts';
import { toPack, unpack } from '../save.ts';
import type { Realm } from '../state.ts';
import type { Card, Store } from '../store.ts';
import type { World } from '../world.ts';
import type { HearthArt } from '../render/art.ts';
import { esc, sign } from '../../systems/widgets.ts';
import { sfx } from '../../../scripts/sound.ts';
import { usePads } from '../../engine/gamepad.ts';
import { toward } from './nav.ts';
import { mini } from './icon.ts';
import { Vista } from '../render/vista.ts';

export interface NewWorld { readonly name: string; readonly seedText: string; readonly mode: Mode }
export interface WorldsOptions {
  readonly store: Store;
  /** False when this browser keeps nothing. */
  readonly keeps: boolean;
  readonly art: HearthArt;
  readonly say?: string;
  open(w: World, s: Realm): void;
  make(q: NewWorld): void;
  back(): void;
}
const rnd = (n: number): number => Math.floor(Math.random() * n);
const when = (t: number): string => { const m = (Date.now() - t) / 60000; return m < 2 ? 'just now' : m < 60 ? `${Math.round(m)} minutes ago` : m < 1440 ? `${Math.round(m / 60)} hours ago` : m < 2880 ? 'yesterday' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' }); };
/** Puts a copy of a world in a file of the player's. */
function give(bytes: Uint8Array, name: string, day: number): void {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.replace(/[^\p{L}\p{N} _-]+/gu, '').trim() || 'world'} - day ${day}.hearthwild`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
}

export class Worlds {
  private readonly o: WorldsOptions;
  private readonly el: HTMLElement;
  private readonly ac = new AbortController();
  private readonly vista: Vista;
  private cards: Card[] = [];
  private view: 'list' | 'new' = 'list';
  private sure: { id: string; what: 'drop' | 'dawn' } | null = null;
  private says = '';
  private draft = { name: nameFrom(rnd(20), rnd(16)), seed: '', mode: 'steady' as Mode };
  private broken = '';
  /** Name, seed and how hard: for whoever wants to choose. */
  private more = false;
  constructor(stage: HTMLElement, o: WorldsOptions) {
    this.o = o;
    this.says = o.say ?? '';
    this.el = document.createElement('div');
    this.el.className = 'hw-worlds';
    this.el.innerHTML = '<canvas class="hw-vista" aria-hidden="true"></canvas><div class="hw-worlds-in"></div>';
    stage.append(this.el);
    this.vista = new Vista(this.el.querySelector('canvas')!, o.art);
    const { signal } = this.ac;
    this.el.addEventListener('click', (e) => void this.click(e), { signal });
    this.el.addEventListener('input', (e) => { const i = e.target as HTMLInputElement; if (i.dataset.in === 'name') this.draft.name = i.value; if (i.dataset.in === 'seed') this.draft.seed = i.value; }, { signal });
    this.el.addEventListener('change', (e) => { const i = e.target as HTMLInputElement; if (i.type === 'file' && i.files?.[0]) void this.bring(i.files[0]); }, { signal });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); this.up(); return; }
      const t = e.target as HTMLElement;
      if (t instanceof HTMLInputElement && t.type !== 'radio' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
      if (e.key === 'Enter' && t instanceof HTMLInputElement) { e.preventDefault(); this.make(); return; }
      const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (d) { e.preventDefault(); toward(this.el, d[0], d[1]); }
    }, { signal });
    usePads(signal, (f) => {
      if (f.used) document.documentElement.setAttribute('data-pad', '');
      if (f.nav) { const [x, y] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[f.nav] as [number, number]; toward(this.el, x, y); }
      if (f.pressed.has('a')) (document.activeElement as HTMLElement | null)?.click();
      if (f.pressed.has('b')) this.up();
    });
    void this.load();
  }
  destroy(): void { this.ac.abort(); this.vista.stop(); this.el.remove(); }
  private up(): void { if (this.sure) { this.sure = null; this.write(); } else if (this.view === 'new' && this.cards.length) { this.view = 'list'; sfx('close'); this.write(true); } else { sfx('close'); this.o.back(); } }
  private async load(): Promise<void> {
    try { this.cards = await this.o.store.list(); } catch (err) { console.error(err); this.says = 'Your worlds could not be read just now. Nothing has been changed.'; }
    if (!this.cards.length) this.view = 'new';
    this.write(true);
  }
  private write(fresh = false): void {
    const was = (document.activeElement as HTMLElement | null)?.dataset?.k;
    const box = this.el.querySelector<HTMLElement>('.hw-worlds-in')!;
    const top = box.querySelector('.hw-worldlist')?.scrollTop ?? 0;
    const note = `${this.o.keeps ? '' : '<p class="hw-warn">This browser will not let the game keep anything. You can play, but put a copy in a file before you close the window.</p>'}${this.says ? `<p class="hw-warn" role="status">${esc(this.says)}</p>` : ''}`;
    box.innerHTML = `<header class="hw-worlds-head"><p class="kicker">Beyond the East Road</p><h2 class="hw-worlds-title">The Hearthwild</h2><p class="hw-worlds-say">The world was forgotten. It comes back wherever somebody keeps a fire.</p></header>${note}${this.view === 'new' ? this.newHtml() : this.listHtml()}`;
    const list = box.querySelector('.hw-worldlist');
    if (list && !fresh) list.scrollTop = top;
    ((was && box.querySelector<HTMLElement>(`[data-k="${CSS.escape(was)}"]`)) || box.querySelector<HTMLElement>('[data-autofocus]'))?.focus({ preventScroll: true });
  }
  private listHtml(): string {
    return `<ul class="hw-worldlist kit-scroll">${this.cards.map((c, i) => {
      const ask = this.sure?.id === c.id ? this.sure.what : null;
      return `<li class="hw-world"><button type="button" class="hw-world-open" data-open="${c.id}" data-k="open-${c.id}"${i ? '' : ' data-autofocus'}>${mini('hearth')}<span class="hw-world-name">${esc(c.name)}</span><span class="hw-world-line">Day ${c.day} · Hearth ${c.level} · ${c.folk} ${c.folk === 1 ? 'neighbour' : 'neighbours'} · ${esc(MODES[c.mode as Mode]?.name ?? '')}</span><span class="hw-world-when">${c.played >= 3600 ? `${(c.played / 3600).toFixed(1)} hours` : `${Math.max(1, Math.round(c.played / 60))} minutes`}, last ${when(c.saved)}</span></button>
        ${ask ? `<div class="hw-row hw-world-ask"><p>${ask === 'drop' ? `${esc(c.name)} will be forgotten for good.` : `${esc(c.name)} goes back to how it was at its last dawn. What came after is lost.`}</p><button type="button" class="btn btn--sm btn--danger" data-sure="${c.id}" data-k="sure-${c.id}">${ask === 'drop' ? 'Forget it' : 'Go back'}</button><button type="button" class="btn btn--sm" data-no data-k="no-${c.id}">Keep it</button></div>`
        : `<div class="hw-row hw-world-more"><button type="button" class="btn btn--sm" data-copy="${c.id}" data-k="copy-${c.id}">Copy to a file</button><button type="button" class="btn btn--sm" data-dawn="${c.id}" data-k="dawn-${c.id}">Back to last dawn</button><button type="button" class="btn btn--sm btn--danger" data-drop="${c.id}" data-k="drop-${c.id}">Forget</button></div>`}</li>`;
    }).join('')}</ul><div class="hw-row hw-worlds-foot"><button type="button" class="btn btn--primary" data-new data-k="new">Remember a new land</button><label class="btn hw-file">From a file<input type="file" accept=".hearthwild" data-k="file"></label><button type="button" class="btn" data-back data-k="back">Back</button></div>`;
  }
  private newHtml(): string {
    const { draft: d } = this;
    const choose = this.more ? `<div class="hw-new"><label class="hw-field"><span>What was it called?</span><span class="hw-row"><input class="hw-input" data-in="name" data-k="name" data-autofocus maxlength="28" value="${esc(d.name)}"><button type="button" class="btn btn--sm btn--icon" data-dice="name" data-k="dn" aria-label="Another name">${sign('star')}</button></span></label>
      <label class="hw-field"><span>Seed <em>any word or number; the same one always gives the same land</em></span><span class="hw-row"><input class="hw-input" data-in="seed" data-k="seed" maxlength="32" placeholder="Leave it to chance" value="${esc(d.seed)}"><button type="button" class="btn btn--sm btn--icon" data-dice="seed" data-k="ds" aria-label="A seed by chance">${sign('star')}</button></span></label>
      <div class="hw-modes" role="radiogroup" aria-label="How hard">${(Object.keys(MODES) as Mode[]).map((m) => `<button type="button" class="hw-mode${d.mode === m ? ' is-on' : ''}" role="radio" aria-checked="${d.mode === m}" data-mode="${m}" data-k="mode-${m}"><b>${MODES[m].name}</b><span>${esc(MODES[m].says)}</span></button>`).join('')}</div></div>` : `<div class="hw-begin">${mini('hearth')}<p class="hw-begin-name">${esc(d.name)}</p><button type="button" class="btn btn--sm btn--icon" data-dice="name" data-k="dn" aria-label="Another name" title="Another name">${sign('star')}</button></div>`;
    return `${choose}<div class="hw-row hw-worlds-foot"><button type="button" class="btn btn--primary hw-go" data-make data-k="make"${this.more ? '' : ' data-autofocus'}>Begin</button><button type="button" class="btn" data-more data-k="more" aria-expanded="${this.more}">${this.more ? 'Fewer options' : 'Options'}</button>${this.cards.length || !this.more ? '' : '<label class="btn hw-file">From a file<input type="file" accept=".hearthwild" data-k="file"></label>'}<button type="button" class="btn" data-up data-k="up">Back</button></div>`;
  }
  private make(): void { if (this.view !== 'new') return; const seedText = this.draft.seed.trim() || String(rnd(4294967295)); sfx('kindle'); this.o.make({ name: this.draft.name.trim() || nameFrom(rnd(20), rnd(16)), seedText, mode: this.draft.mode }); }
  private async click(e: MouseEvent): Promise<void> {
    const t = e.target as HTMLElement;
    const on = (k: string) => t.closest<HTMLElement>(`[data-${k}]`);
    let q: HTMLElement | null;
    if ((q = on('open'))) { await this.enter(q.dataset.open!, 'now'); return; }
    if (on('more')) { this.more = !this.more; sfx('notch'); this.write(); return; }
    if (on('new')) { this.view = 'new'; this.says = ''; sfx('select'); this.write(true); return; }
    if (on('make')) { this.make(); return; }
    if (on('back')) { sfx('close'); this.o.back(); return; }
    if (on('up')) { this.up(); return; }
    if ((q = on('dice'))) { if (q.dataset.dice === 'name') this.draft.name = nameFrom(rnd(20), rnd(16)); else this.draft.seed = String(rnd(4294967295)); sfx('notch'); this.write(); return; }
    if ((q = on('mode'))) { this.draft.mode = q.dataset.mode as Mode; sfx('notch'); this.write(); return; }
    if ((q = on('drop'))) { this.sure = { id: q.dataset.drop!, what: 'drop' }; sfx('select'); this.write(); this.el.querySelector<HTMLElement>('[data-no]')?.focus(); return; }
    if ((q = on('dawn'))) { this.sure = { id: q.dataset.dawn!, what: 'dawn' }; sfx('select'); this.write(); this.el.querySelector<HTMLElement>('[data-no]')?.focus(); return; }
    if (on('no')) { this.sure = null; this.write(); return; }
    if ((q = on('sure'))) {
      const { id, what } = this.sure ?? { id: '', what: 'dawn' };
      this.sure = null;
      if (id !== q.dataset.sure) return;
      if (what === 'dawn') { await this.enter(id, 'dawn'); return; }
      try { await this.o.store.drop(id); sfx('ash'); this.says = ''; } catch { this.says = 'It could not be let go of just now.'; }
      await this.load();
      return;
    }
    if ((q = on('copy'))) { const c = this.cards.find((k) => k.id === q!.dataset.copy); try { const b = c && (await this.o.store.read(c.id)); if (c && b) { give(b, c.name, c.day); this.says = `A copy of ${c.name} is in your downloads.`; sfx('notch'); } } catch { this.says = 'The copy could not be made.'; } this.write(); }
  }
  private async enter(id: string, copy: 'now' | 'dawn'): Promise<void> {
    sfx('kindle');
    const c = this.cards.find((k) => k.id === id);
    try {
      const b = await this.o.store.read(id, copy);
      if (!b) throw new Error('It is empty.');
      const { w, s } = unpack(b);
      this.o.open(w, s);
    } catch (err) {
      console.error(err);
      if (copy === 'now' && this.broken !== id) { this.broken = id; this.sure = { id, what: 'dawn' }; this.says = `${c?.name ?? 'That world'} could not be opened as it was left: ${err instanceof Error ? err.message : ''} It can be opened as it was at its last dawn.`; } else this.says = `${c?.name ?? 'That world'} could not be opened. ${err instanceof Error ? err.message : ''} Nothing has been changed.`;
      this.write();
    }
  }
  /** A world out of a file joins the others; one that is here already is never written over. */
  private async bring(f: File): Promise<void> {
    try {
      const { w, s } = unpack(new Uint8Array(await f.arrayBuffer()));
      if (this.cards.some((c) => c.id === s.id)) { s.id = `w${Date.now().toString(36)}${rnd(1296).toString(36)}`; s.name = `${s.name} (copy)`.slice(0, 40); }
      await this.o.store.write(toPack(w, s, Date.now()), true);
      this.says = `${s.name} is among your worlds.`;
      this.view = 'list';
      sfx('chime');
    } catch (err) { this.says = err instanceof Error ? err.message : 'That file could not be read.'; }
    const say = this.says;
    await this.load();
    this.says = say;
  }
}
