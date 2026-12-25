/**
 * What stands on the glass (T-176, T-177): hearts, the one thing to do next, and what is in hand. The rest comes when it
 * has a use (rules/unfold.ts), and never more than two things are said at once.
 */
import { dayOfSeason, isFeast, seasonOf } from '../data/year.ts';
import { DAY, PLAYER } from '../data/balance.ts';
import { itemOf } from '../data/items.ts';
import type { Goal } from '../data/goals.ts';
import type { HearthLevel } from '../data/balance.ts';
import type { Now } from '../rules/next.ts';
import { clock, LATELY, type BoonLeft, type Realm } from '../state.ts';
import { isTide, tideWaves, type DawnNote } from '../rules/day.ts';
import { stallHours } from '../rules/trade.ts';
import { esc, sign } from '../../systems/widgets.ts';
import type { HearthGame } from '../game.ts';
import { paintParty } from '../../net/company.ts';
import { icon, mini } from './icon.ts';
import { RECIPES } from '../data/recipes.ts';
import { have, known } from '../rules/craft.ts';

/** So many notes stand on the glass at once; the others wait their turn, and the oldest of them are only written down. */
const SHOWN = 2;
const WAITING = 5;

/** The bar shows what is in it and one free place, and never gets shorter again. */
function slots(s: Realm): number {
  if (!s.path) return PLAYER.hot;
  let n = 0;
  s.me.bag.slice(0, PLAYER.hot).forEach((b, i) => { if (b) n = i + 1; });
  const at = Math.min(PLAYER.hot, Math.max(s.tally.slots ?? 1, n + (s.hearth.thing ? 1 : 0), s.me.hot + 1));
  if (at !== s.tally.slots) s.tally.slots = at;
  return at;
}
export class HearthHud {
  readonly root: HTMLElement;
  private readonly g: HearthGame;
  private readonly hearts: HTMLElement;
  private readonly ember: HTMLElement;
  private readonly boons: HTMLElement;
  private readonly hot: HTMLElement;
  private readonly naming: HTMLElement;
  private readonly notes: HTMLElement;
  private readonly gots: HTMLElement;
  private readonly plaque: HTMLElement;
  private readonly fetch: HTMLElement;
  private readonly card: HTMLElement;
  private readonly dock: HTMLElement;
  private readonly queue: { icon: string; text: string }[] = [];
  private cardT = 0;
  /** Something large is being said: the small pictures wait until it is over. */
  get telling(): boolean { return this.cardT > 0 || this.title.classList.contains('is-on'); }
  private readonly title: HTMLElement;
  /** What should be in the hand next: its place on the bar is lit up until it is. */
  private wanted = '';
  private tickT = 0;
  private readonly wishes: HTMLElement;
  private readonly time: HTMLElement;
  private readonly purse: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly tools: HTMLElement;
  private readonly why: HTMLElement;
  /** Which kept recipes have all they ask for: said once. */
  private readonly full = new Set<string>();
  private keys = { wish: '', hearts: '', hot: '', time: '', boons: '', boss: '', ember: '', why: '', now: '', open: '' };
  private readonly got_ = new Map<string, { n: number; t: number; el: HTMLElement }>();
  private readonly lines: { el: HTMLElement; t: number; text: string }[] = [];
  private nameT = 0;
  constructor(g: HearthGame, signal: AbortSignal) {
    this.g = g;
    const el = document.createElement('div');
    el.className = 'hw-hud';
    el.innerHTML = `
      <div class="hw-life"><div class="hw-hearts" role="img"></div><div class="hw-ember" role="img"><i class="hw-flame" aria-hidden="true"></i><span class="hw-trough"><span class="hw-fill"></span></span></div><div class="hw-boons"></div></div>
      <div class="hw-side"><div class="hw-time"></div><div class="hw-purse"><i class="hw-coin" aria-hidden="true"></i><b></b></div><ul class="hw-wishes" aria-label="Kept in sight"></ul></div>
      <button type="button" class="hw-now" data-hw="journal" tabindex="-1" hidden></button>
      <button type="button" class="hw-fetch" data-hw="fetch" tabindex="-1" hidden>${icon('hearth')}<span>Back to the fire</span></button>
      <div class="hw-grown" role="status" hidden></div>
      <div class="hw-boss" hidden></div>
      <div class="hw-notes" role="log" aria-live="polite"></div>
      <div class="hw-gots" aria-hidden="true"></div>
      <p class="hw-why" role="status" aria-live="polite"></p>
      <div class="hw-foot"><p class="hw-naming" aria-live="polite"></p><div class="hw-tools" role="toolbar" aria-label="Building" hidden></div>
        <div class="hw-dock"><button type="button" class="btn btn--sm btn--icon hw-open" data-hw="bag" aria-label="Bag (I)" title="Bag (I)">${sign('bag')}<kbd>I</kbd></button><div class="hw-hot" role="toolbar" aria-label="In hand"></div><button type="button" class="btn btn--sm btn--icon hw-open" data-hw="make" aria-label="Make (T)" title="Make things (T)">${mini('timber-warhammer')}<kbd>T</kbd></button><button type="button" class="btn btn--sm btn--icon hw-open" data-hw="build" aria-label="Build (B)" title="Build (B)">${mini('cottage')}<kbd>B</kbd></button></div></div>`;
    g.ui.root.querySelector('.g-hint')!.before(el);
    this.root = el;
    const q = (s: string) => el.querySelector<HTMLElement>(s)!;
    this.hearts = q('.hw-hearts'); this.ember = q('.hw-ember'); this.boons = q('.hw-boons'); this.hot = q('.hw-hot'); this.naming = q('.hw-naming'); this.notes = q('.hw-notes'); this.gots = q('.hw-gots');
    this.fetch = q('.hw-fetch'); this.plaque = q('.hw-now'); this.card = q('.hw-grown'); this.dock = q('.hw-dock'); this.wishes = q('.hw-wishes'); this.time = q('.hw-time'); this.purse = q('.hw-purse b'); this.boss = q('.hw-boss'); this.tools = q('.hw-tools'); this.why = q('.hw-why');
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-hot],[data-hw]');
      if (!b) return;
      b.blur();
      if (g.ui.panelOpen) return;
      if (b.dataset.hot) { if (g.hands.build) g.setBuild(null); const i = Number(b.dataset.hot); if (g.s.me.hot === i && g.ui.isTouch) { const it = g.hands.item; if (it && ['food', 'drink', 'draught', 'use', 'plan'].includes(it.kind)) g.hands.spend(it); } g.select(i); return; }
      this.command(b.dataset.hw!);
    }, { signal });
    // A title that has faded is over: the plaque comes back in its place.
    const title = this.title = g.ui.root.querySelector<HTMLElement>('.g-title')!;
    title.addEventListener('animationend', (e) => { if (e.target === title) title.classList.remove('is-on'); }, { signal });
    this.card.addEventListener('click', () => { this.cardT = 0.3; }, { signal });
    el.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }
  destroy(): void { this.root.remove(); }
  /** Who is here with one (T-180), how they are, and where to look for them. */
  private party: HTMLElement | null = null;
  private partyT = 0;
  private friends(dt: number): void {
    const { g } = this;
    const { company } = g;
    if (!company) { if (this.party) { this.party.remove(); this.party = null; g.panels.company(); } return; }
    if ((this.partyT -= dt) > 0) return;
    this.partyT = 0.25;
    if (!this.party) { this.party = document.createElement('div'); this.party.className = 'g-party'; this.root.querySelector('.hw-side')!.append(this.party); }
    paintParty(this.party, company.room.code, [...company.friends.values()].sort((a, b) => a.slot - b.slot).map((f) => {
      const x = Math.round((f.cx - g.me.cx) / 160) * 10;
      const y = Math.round((f.cy - g.me.cy) / 160) * 10;
      const far = Math.abs(x) > 20 || Math.abs(y) > 10 ? (Math.abs(x) >= Math.abs(y) ? `${Math.abs(x)} blocks ${x < 0 ? 'west' : 'east'}` : `${Math.abs(y)} blocks ${y < 0 ? 'up' : 'down'}`) : '';
      return { slot: f.slot, name: f.name, hp: f.hp, max: f.max, place: !f.here ? 'Arriving' : f.lost ? 'Fallen' : f.abed ? 'Lying down' : far };
    }));
    g.panels.company();
  }
  size(): void { /* The sheet of styles does it. */ }
  private command(what: string): void {
    const { g } = this;
    const b = g.hands.build;
    if (what === 'bag') g.page('bag');
    else if (what === 'fetch') { if (g.fetches) { g.goHome(); g.guide.fresh(); } }
    else if (what === 'make') { if (b) g.setBuild(null); g.page('make'); } else if (what === 'journal') g.page('book');
    else if (what === 'build') { if (b) g.setBuild(null); else g.page('build'); } else if (what === 'book') g.panels.build();
    else if (!b) return;
    else if (what === 'field') { b.field = !b.field; b.drag = null; g.sfx('notch'); this.bar(); } else if (what === 'flip') { g.hands.flip = !g.hands.flip; g.sfx('turn'); } else if (what === 'done') g.setBuild(null);
    else if (what === 'place' || what === 'raze' || what === 'copy') { b.mode = what; b.drag = null; g.sfx('notch'); this.bar(); }
  }

  // ── Words ──────────────────────────────────────────────────────────────────
  clock(): string { return clock(this.g.hour); }
  /** Said on the glass when there is room for it, and written down in the Book either way. */
  note(ic: string, text: string): void {
    const { s } = this.g;
    if (this.lines.some((q) => q.text === text) || this.queue.some((q) => q.text === text)) return;
    s.lately.push([s.day, ic, text]);
    if (s.lately.length > LATELY) s.lately.shift();
    this.queue.push({ icon: ic, text });
    if (this.queue.length > WAITING) this.queue.shift();
  }
  private say(ic: string, text: string): void {
    const el = document.createElement('div');
    el.className = 'hw-note';
    el.innerHTML = `${mini(ic)}<span>${esc(text)}</span>`;
    this.notes.append(el);
    this.lines.push({ el, text, t: 3.6 + text.length * 0.045 });
  }
  got(id: string, n: number): void {
    const was = this.got_.get(id);
    const total = (was?.n ?? 0) + n;
    const el = was?.el ?? document.createElement('div');
    if (!was) { el.className = 'hw-got'; this.gots.append(el); if (this.got_.size > 7) { const [k, v] = [...this.got_][0]!; v.el.remove(); this.got_.delete(k); } }
    el.innerHTML = `<b>+${total}</b>${mini(id)}<span>${esc(itemOf(id).name)}</span>`;
    el.classList.remove('is-new');
    void el.offsetWidth;
    el.classList.add('is-new');
    this.got_.set(id, { n: total, t: 3.2, el });
  }
  coin(): void { const p = this.purse.parentElement!; p.classList.remove('is-new'); void p.offsetWidth; p.classList.add('is-new'); this.purse.textContent = this.g.s.glints.toLocaleString('en-GB'); }
  flinch(): void { this.hearts.classList.remove('is-hit'); void this.hearts.offsetWidth; this.hearts.classList.add('is-hit'); }
  saved(ok: boolean): void { this.time.classList.toggle('is-unsaved', !ok); }
  /** What to do next: a picture, a few words, and how much of it is done. */
  now(q: Now | null): void {
    const { g } = this;
    const step = q?.step;
    const key = step ? `${step.key}:${step.have ?? ''}:${step.want ?? ''}` : '';
    if (key === this.keys.now) return;
    const was = this.keys.now.split(':').slice(0, 2).join(':');
    this.keys.now = key;
    this.plaque.hidden = !step;
    // The button that would do it is lit up, so that nobody has to look for it.
    this.wanted = step?.do === 'put' ? step.id : '';
    this.keys.hot = '';
    this.dock.dataset.want = step?.key === 'room' && !step.things ? 'bag' : step?.do === 'make' ? (g.hands.owned(step.id) ? '' : 'make') : '';
    if (!step) return;
    const n = step.want && step.want > 1 ? `<b>${Math.min(step.have ?? 0, step.want)}<i>/</i>${step.want}</b>` : '';
    const p = step.want && step.want > 1 ? Math.min(1, (step.have ?? 0) / step.want) : 0;
    this.plaque.innerHTML = `${icon(step.id)}<span class="hw-now-text">${esc(step.text)}${n}</span>${n ? `<span class="hw-now-bar"><i style="width:${Math.round(p * 100)}%"></i></span>` : ''}`;
    this.plaque.setAttribute('aria-label', `Next: ${step.text}${n ? `, ${step.have} of ${step.want}` : ''}`);
    this.plaque.title = q!.goal ? `${q!.goal.title}. ${q!.goal.says}` : q!.wish ? `For ${itemOf(q!.wish).name.toLowerCase()}` : q!.step.text;
    if (key.split(':').slice(0, 2).join(':') !== was) { this.plaque.classList.remove('is-new'); void this.plaque.offsetWidth; this.plaque.classList.add('is-new'); }
  }
  /** An aim met: the plaque says so for a breath, before the next one. */
  met(g: Goal): void { if (g.aim) { this.plaque.classList.remove('is-met'); void this.plaque.offsetWidth; this.plaque.classList.add('is-met'); } else this.note(g.gives[0]?.[0] ?? g.icon, `${g.title}: done.`); }
  /** The fire has grown: three pictures of what begins now. Nothing stops for it. */
  opened(level: number, at: HearthLevel): void {
    this.card.innerHTML = `<p class="hw-grown-head">The fire has grown</p><p class="hw-grown-says">${esc(at.says)}</p>${at.news.length ? `<ul>${at.news.map(([id, t], i) => `<li style="--i:${i}">${icon(id, true)}<span>${esc(t)}</span></li>`).join('')}</ul>` : ''}`;
    this.card.dataset.level = String(level);
    this.card.hidden = false;
    this.card.classList.remove('is-leaving');
    this.cardT = 6;
  }
  dawn(list: readonly DawnNote[]): void {
    const { g } = this;
    const z = seasonOf(g.s.day);
    if (dayOfSeason(g.s.day) === 1) g.ui.showTitle(z.name, z.says, `Day ${g.s.day} · ${g.weather.name}`);
    else g.ui.showTitle(`Day ${g.s.day}`, g.weather.says);
    list.forEach((n, i) => (i < SHOWN ? this.note(n.icon, n.text) : this.quiet(n.icon, n.text)));
  }
  /** Only written down. */
  private quiet(ic: string, text: string): void { const { s } = this.g; s.lately.push([s.day, ic, text]); if (s.lately.length > LATELY) s.lately.shift(); }
  /** What the kept recipes still ask for, counted out of the bag and, at home, the stores. */
  wish(): void {
    const { g } = this;
    const { wish } = g.s;
    if (!wish.length) { if (this.keys.wish) { this.keys.wish = ''; this.wishes.replaceChildren(); this.full.clear(); } return; }
    const bags = g.bags();
    const rows = wish.map((id) => { const all = RECIPES.filter((r) => r.out === id && known(g.s, r)); const r = all.find((q) => q.needs.every(([k, n]) => have(bags, k) >= n)) ?? all[0] ?? RECIPES.find((q) => q.out === id); return { id, needs: (r?.needs ?? []).map(([k, n]) => [k, n, Math.min(n, have(bags, k))] as const) }; });
    const key = rows.map((w) => `${w.id}:${w.needs.map((k) => k[2]).join()}`).join('|');
    if (key === this.keys.wish) return;
    this.keys.wish = key;
    this.wishes.innerHTML = rows.map((w) => { const all = w.needs.every(([, n, q]) => q >= n); return `<li class="hw-wish${all ? ' is-full' : ''}"><p>${mini(w.id)}<span>${esc(itemOf(w.id).name)}</span></p><div>${w.needs.map(([k, n, q]) => `<span class="${q >= n ? 'is-had' : ''}" title="${esc(itemOf(k).name)}">${mini(k)}<b>${q}/${n}</b></span>`).join('')}</div></li>`; }).join('');
    for (const w of rows) { const all = w.needs.every(([, n, q]) => q >= n); if (all && !this.full.has(w.id)) { this.full.add(w.id); this.note(w.id, `${itemOf(w.id).name}: you have all it asks for.`); g.sfx('chime'); } else if (!all) this.full.delete(w.id); }
    for (const id of [...this.full]) if (!wish.includes(id)) this.full.delete(id);
  }
  held(name = true): void { this.keys.hot = ''; if (!name) return; const it = this.g.hands.item; this.naming.textContent = it ? it.name : ''; this.naming.classList.remove('is-on'); void this.naming.offsetWidth; if (it) this.naming.classList.add('is-on'); this.nameT = 1.6; this.keys.hot = ''; }
  /** Steps through what the building book last showed, without opening it. */
  cycleBuild(d: number): void {
    const { g } = this;
    const b = g.hands.build!;
    const list = g.panels.sameKind(b.item);
    if (b.mode !== 'place' || list.length < 2) return;
    b.item = list[(list.indexOf(b.item ?? '') + d + list.length) % list.length]!;
    g.sfx('notch');
    this.bar();
  }
  /** The row of tools over the bar while one builds. */
  bar(): void {
    const { g } = this;
    const b = g.hands.build;
    this.tools.hidden = !b;
    this.root.classList.toggle('is-building', !!b);
    if (!b) return;
    const it = b.item ? itemOf(b.item) : null;
    const more = it && b.mode === 'place' ? g.panels.makeable(it.id) : 0;
    const key = (k: string, t: string, on: boolean, hint: string) => `<button type="button" class="btn btn--sm${on ? ' btn--primary' : ''}" data-hw="${k}" aria-pressed="${on}" title="${hint}">${t}</button>`;
    this.tools.innerHTML = `${it && b.mode === 'place' ? `<button type="button" class="hw-building" data-hw="book" title="Choose something else (B)">${icon(it.id)}<span>${esc(it.name)}<b>${g.hands.owned(it.id)}${more ? `<i title="Made as you build, out of what lies at hand"> +${more}</i>` : ''}</b></span></button>` : `<span class="hw-building"><span>${b.mode === 'raze' ? 'Taking down' : b.mode === 'copy' ? 'Draw round what you want to keep' : b.mode === 'paste' ? esc(b.paste?.name ?? '') : 'Choose something'}</span></span>`}${key('place', 'Place', b.mode === 'place', 'Set things down')}${key('raze', 'Take down', b.mode === 'raze', 'Everything comes back to the bag')}${key('copy', 'Copy', b.mode === 'copy', 'Keep a drawing of what you built')}${key('field', 'Area', b.field, 'Drag out a whole field (Q)')}${key('flip', 'Turn', false, 'Turn it round (R)')}${key('done', 'Done', false, 'Leave (Esc)')}`;
  }

  // ── Every step, and now and then ───────────────────────────────────────────
  tick(dt: number): void {
    const { g } = this;
    this.friends(dt);
    const { s } = g;
    for (let i = this.lines.length - 1; i >= 0; i--) { const q = this.lines[i]!; q.t -= dt; if (q.t < 0.4) q.el.classList.add('is-leaving'); if (q.t <= 0) { q.el.remove(); this.lines.splice(i, 1); } }
    for (const [k, q] of this.got_) if ((q.t -= dt) <= 0) { q.el.remove(); this.got_.delete(k); }
    const astray = g.guide.astray && this.card.hidden;
    if (this.fetch.hidden === astray) this.fetch.hidden = !astray;
    if (this.nameT > 0 && (this.nameT -= dt) <= 0) this.naming.classList.remove('is-on');
    // The next in the queue, once there is room and nothing larger is being said.
    if (this.queue.length && this.lines.length < SHOWN && (this.tickT -= dt) <= 0 && !g.ui.busy && this.cardT <= 0) { const q = this.queue.shift()!; this.say(q.icon, q.text); this.tickT = 0.7; }
    if (this.cardT > 0 && (this.cardT -= dt) <= 0) this.card.hidden = true; else if (this.cardT > 0 && this.cardT < 0.35) this.card.classList.add('is-leaving');
    const hk = `${Math.round(s.me.hp * 4)}/${g.q.full}`;
    if (hk !== this.keys.hearts) {
      this.keys.hearts = hk;
      let out = '';
      for (let i = 0; i < Math.ceil(g.q.full); i++) { const q = Math.max(0, Math.min(4, Math.round((s.me.hp - i) * 4))); out += `<i class="hw-heart" style="--h:var(--hw-heart-${q})"></i>`; }
      this.hearts.innerHTML = out;
      this.hearts.setAttribute('aria-label', `${s.me.hp} of ${g.q.full} hearts`);
      this.hearts.classList.toggle('is-low', s.me.hp <= 1.5);
    }
    const share = s.me.ember / g.q.most;
    const ek = `${Math.round(share * 200)}:${g.home}`;
    if (ek !== this.keys.ember) { this.keys.ember = ek; this.ember.style.setProperty('--p', share.toFixed(3)); this.ember.classList.toggle('is-low', share < 0.25); this.ember.classList.toggle('is-home', g.home); this.ember.setAttribute('aria-label', `Ember ${Math.round(share * 100)}%`); }
    const w = g.hands.why?.text ?? '';
    if (w !== this.keys.why) { this.keys.why = w; this.why.textContent = w; this.why.classList.toggle('is-on', !!w); }
    this.hotbar();
    const k = g.wild.keeper;
    const bk = k ? `${k.id}:${Math.round((k.hp / k.max) * 200)}` : g.wild.tide ? `tide:${g.wild.tide.wave}:${g.wild.tide.left}` : '';
    if (bk !== this.keys.boss) {
      const was = this.keys.boss.split(':')[0];
      this.keys.boss = bk;
      this.boss.hidden = !bk;
      if (k) { if (was !== String(k.id)) this.boss.innerHTML = `<p>${esc(k.k.name)}</p><span class="hw-trough"><span class="hw-fill"></span></span>`; this.boss.style.setProperty('--p', Math.max(0, k.hp / k.max).toFixed(3)); } else if (g.wild.tide) this.boss.innerHTML = `<p>${esc(g.wild.face?.name ?? (s.whole ? 'The Long Night' : 'The Blank Tide'))}</p><span class="hw-tide">${Array.from({ length: tideWaves(s) }, (_, i) => i + 1).map((n) => `<i class="${n <= g.wild.tide!.wave ? 'is-on' : ''}"></i>`).join('')}</span>`;
    }
  }
  private hotbar(): void {
    const { g } = this;
    const { bag, hot } = g.s.me;
    const b = g.hands.build;
    let key = `${b ? 'b' : hot}`;
    for (let i = 0; i < PLAYER.hot; i++) { const q = bag[i]; key += q ? `|${q.id}${q.n}` : '|'; }
    if (g.hands.draughtCool > 0) key += `~${Math.ceil(g.hands.draughtCool)}`;
    key += `#${slots(g.s)}`;
    if (key === this.keys.hot) return;
    this.keys.hot = key;
    this.hot.innerHTML = Array.from({ length: slots(g.s) }, (_, i) => { const q = bag[i]; const on = !b && i === hot; const cool = q && g.hands.draughtCool > 0 && itemOf(q.id).kind === 'draught' && itemOf(q.id).heals; return `<button type="button" class="g-slot hw-hotslot${cool ? ' is-cooling' : ''}${q && !on && q.id === this.wanted ? ' is-wanted' : ''}" data-hot="${i}" tabindex="-1" aria-pressed="${on}" aria-label="${esc(q ? itemOf(q.id).name : 'Empty')}, ${(i + 1) % 10}">${q ? icon(q.id) : ''}<span class="g-slot-key" aria-hidden="true">${(i + 1) % 10}</span>${q && q.n > 1 ? `<b>${q.n > 9999 ? '9999' : q.n}</b>` : ''}</button>`; }).join('');
    if (b) this.bar();
  }
  /** What changes slowly. */
  refresh(): void {
    const { g } = this;
    this.wish();
    const { s } = g;
    const parts = (['bag', 'make', 'build', 'map', 'dial', 'ember', 'purse', 'season'] as const).filter((p) => g.opened(p));
    const ok = parts.join(' ');
    if (ok !== this.keys.open) {
      const old = this.keys.open;
      this.keys.open = ok;
      this.root.dataset.open = ok;
      // What has just come is shown to be new.
      if (old || s.played > 3) for (const p of parts) if (!old.split(' ').includes(p)) { const b = this.dock.querySelector<HTMLElement>(`[data-hw="${p}"]`); if (b) { b.classList.add('is-fresh'); setTimeout(() => b.classList.remove('is-fresh'), 9000); } }
    }
    const h = g.hour;
    const stall = s.hearth.level >= 2 && g.counterId > 0;
    const tide = isTide(s);
    const tk = `${s.day}:${this.clock()}:${s.weather}:${g.opened('season')}:${g.town.open && stallHours(h)}:${tide}:${!!g.wild.tide}`;
    if (tk !== this.keys.time) {
      this.keys.time = tk;
      const night = h >= DAY.night && h < DAY.late;
      const p = night ? (h - DAY.night) / (DAY.late - DAY.night) : h >= DAY.late ? 0 : h / DAY.night;
      this.time.innerHTML = `<span class="hw-dial${night ? ' is-night' : ''}" style="--a:${(p * 180 - 90).toFixed(0)}deg" aria-hidden="true"><i></i></span><span class="hw-when" title="${this.clock()} · ${esc(g.weather.name)} · ${esc(seasonOf(s.day).name)}"><b>Day ${s.day}</b>${g.opened('season') ? `<i class="hw-season is-${seasonOf(s.day).id}">${esc(seasonOf(s.day).name)}</i>` : ''}${tide ? `<em class="is-tide">${s.whole ? 'A Long Night' : g.wild.tide ? 'The Tide is here' : 'The Tide comes tonight'}</em>` : isFeast(s.day) && s.hearth.level >= 3 && h < DAY.late ? `<em>${esc(seasonOf(s.day).feast.name)}</em>` : stall && g.town.open && stallHours(h) ? '<em>The stall is open</em>' : ''}</span>`;
    }
    const purse = s.glints.toLocaleString('en-GB');
    if (this.purse.textContent !== purse) this.purse.textContent = purse;
    const list: BoonLeft[] = [s.me.food, s.me.drink, ...s.me.draughts].filter((l): l is BoonLeft => !!l);
    const bk = list.map((l) => `${l.id}${Math.ceil(l.left / 5)}`).join();
    if (bk !== this.keys.boons) { this.keys.boons = bk; this.boons.innerHTML = list.map((l) => `<span class="hw-boon" title="${esc(itemOf(l.id).name)}">${mini(l.id)}<b>${l.left >= 60 ? `${Math.floor(l.left / 60)}m` : `${Math.ceil(l.left)}s`}</b></span>`).join(''); }
  }
}
