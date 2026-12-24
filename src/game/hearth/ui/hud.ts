/** What stands on the glass (T-176): hearts and ember, the hour, the ten things in hand, what to do next, what was found. */
import { dayOfSeason, isFeast, seasonOf } from '../data/year.ts';
import { DAY, PLAYER } from '../data/balance.ts';
import { itemOf } from '../data/items.ts';
import type { Goal } from '../data/goals.ts';
import { clock, type BoonLeft } from '../state.ts';
import { isTide, tideWaves, type DawnNote } from '../rules/day.ts';
import { stallHours } from '../rules/trade.ts';
import { esc, sign } from '../../systems/widgets.ts';
import type { HearthGame } from '../game.ts';
import { icon, mini } from './icon.ts';
import { RECIPES } from '../data/recipes.ts';
import { have, known } from '../rules/craft.ts';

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
  private readonly goalBox: HTMLElement;
  private readonly wishes: HTMLElement;
  private readonly time: HTMLElement;
  private readonly purse: HTMLElement;
  private readonly boss: HTMLElement;
  private readonly tools: HTMLElement;
  private readonly why: HTMLElement;
  /** Which kept recipes have all they ask for: said once. */
  private readonly full = new Set<string>();
  private keys = { wish: '', hearts: '', hot: '', time: '', boons: '', boss: '', ember: '', why: '' };
  private readonly got_ = new Map<string, { n: number; t: number; el: HTMLElement }>();
  private readonly lines: { el: HTMLElement; t: number }[] = [];
  private nameT = 0;
  private fresh = 0;
  constructor(g: HearthGame, signal: AbortSignal) {
    this.g = g;
    const el = document.createElement('div');
    el.className = 'hw-hud';
    el.innerHTML = `
      <div class="hw-life"><div class="hw-hearts" role="img"></div><div class="hw-ember" role="img"><i class="hw-flame" aria-hidden="true"></i><span class="hw-trough"><span class="hw-fill"></span></span></div><div class="hw-boons"></div></div>
      <div class="hw-side"><div class="hw-time"></div><div class="hw-purse"><i class="hw-coin" aria-hidden="true"></i><b></b></div><div class="hw-goal" hidden></div><ul class="hw-wishes" aria-label="Kept in sight"></ul></div>
      <div class="hw-boss" hidden></div>
      <div class="hw-notes" role="log" aria-live="polite"></div>
      <div class="hw-gots" aria-hidden="true"></div>
      <p class="hw-why" role="status" aria-live="polite"></p>
      <div class="hw-foot"><p class="hw-naming" aria-live="polite"></p><div class="hw-tools" role="toolbar" aria-label="Building" hidden></div>
        <div class="hw-dock"><button type="button" class="btn btn--sm btn--icon hw-open" data-hw="bag" aria-label="Bag (I)" title="Bag (I)">${sign('bag')}</button><div class="hw-hot" role="toolbar" aria-label="In hand"></div><button type="button" class="btn btn--sm btn--icon hw-open" data-hw="build" aria-label="Building book (B)" title="Building book (B)">${sign('gate')}</button></div></div>`;
    g.ui.root.querySelector('.g-hint')!.before(el);
    this.root = el;
    const q = (s: string) => el.querySelector<HTMLElement>(s)!;
    this.hearts = q('.hw-hearts'); this.ember = q('.hw-ember'); this.boons = q('.hw-boons'); this.hot = q('.hw-hot'); this.naming = q('.hw-naming'); this.notes = q('.hw-notes'); this.gots = q('.hw-gots');
    this.goalBox = q('.hw-goal'); this.wishes = q('.hw-wishes'); this.time = q('.hw-time'); this.purse = q('.hw-purse b'); this.boss = q('.hw-boss'); this.tools = q('.hw-tools'); this.why = q('.hw-why');
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-hot],[data-hw]');
      if (!b) return;
      b.blur();
      if (g.ui.panelOpen) return;
      if (b.dataset.hot) { if (g.hands.build) g.setBuild(null); const i = Number(b.dataset.hot); if (g.s.me.hot === i && g.ui.isTouch) { const it = g.hands.item; if (it && ['food', 'drink', 'draught', 'use', 'plan'].includes(it.kind)) g.hands.spend(it); } g.select(i); return; }
      this.command(b.dataset.hw!);
    }, { signal });
    el.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  }
  destroy(): void { this.root.remove(); }
  size(): void { /* The sheet of styles does it. */ }
  private command(what: string): void {
    const { g } = this;
    const b = g.hands.build;
    if (what === 'bag') g.panels.bag();
    else if (what === 'build') { if (b) g.setBuild(null); else g.panels.build(); } else if (what === 'book') g.panels.build();
    else if (!b) return;
    else if (what === 'field') { b.field = !b.field; b.drag = null; g.sfx('notch'); this.bar(); } else if (what === 'flip') { g.hands.flip = !g.hands.flip; g.sfx('turn'); } else if (what === 'done') g.setBuild(null);
    else if (what === 'place' || what === 'raze' || what === 'copy') { b.mode = what; b.drag = null; g.sfx('notch'); this.bar(); }
  }

  // ── Words ──────────────────────────────────────────────────────────────────
  clock(): string { return clock(this.g.hour); }
  note(ic: string, text: string): void {
    const el = document.createElement('div');
    el.className = 'hw-note';
    el.innerHTML = `${mini(ic)}<span>${esc(text)}</span>`;
    this.notes.append(el);
    this.lines.push({ el, t: 4.5 + text.length * 0.045 });
    while (this.lines.length > 5) this.lines.shift()!.el.remove();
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
  goal(g: Goal | null): void { this.goalBox.hidden = !g; if (g && this.goalBox.dataset.id !== g.id) { this.goalBox.dataset.id = g.id; this.goalBox.innerHTML = `<p class="hw-goal-part">${esc(g.part)}</p><p class="hw-goal-name">${esc(g.title)}</p><p class="hw-goal-says">${esc(g.says)}</p>`; this.goalBox.classList.remove('is-new'); void this.goalBox.offsetWidth; this.goalBox.classList.add('is-new'); this.fresh = 12; } }
  goalMet(g: Goal): void { this.note(g.gives[0]?.[0] ?? 'memory-splinter', `${g.title}: done.`); }
  dawn(list: readonly DawnNote[]): void {
    const { g } = this;
    const z = seasonOf(g.s.day);
    if (dayOfSeason(g.s.day) === 1) g.ui.showTitle(z.name, z.says, `Day ${g.s.day} · ${g.weather.name}`);
    else g.ui.showTitle(`Day ${g.s.day}`, `${g.weather.name}. ${g.weather.says}`);
    list.slice(0, 6).forEach((n) => this.note(n.icon, n.text));
  }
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
  held(): void { const it = this.g.hands.item; this.naming.textContent = it ? it.name : ''; this.naming.classList.remove('is-on'); void this.naming.offsetWidth; if (it) this.naming.classList.add('is-on'); this.nameT = 1.6; this.keys.hot = ''; }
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
    const { s } = g;
    for (let i = this.lines.length - 1; i >= 0; i--) { const q = this.lines[i]!; q.t -= dt; if (q.t < 0.4) q.el.classList.add('is-leaving'); if (q.t <= 0) { q.el.remove(); this.lines.splice(i, 1); } }
    for (const [k, q] of this.got_) if ((q.t -= dt) <= 0) { q.el.remove(); this.got_.delete(k); }
    if (this.nameT > 0 && (this.nameT -= dt) <= 0) this.naming.classList.remove('is-on');
    if (this.fresh > 0 && (this.fresh -= dt) <= 0) this.goalBox.classList.remove('is-new');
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
    if (key === this.keys.hot) return;
    this.keys.hot = key;
    this.hot.innerHTML = Array.from({ length: PLAYER.hot }, (_, i) => { const q = bag[i]; const on = !b && i === hot; const cool = q && g.hands.draughtCool > 0 && itemOf(q.id).kind === 'draught' && itemOf(q.id).heals; return `<button type="button" class="g-slot hw-hotslot${cool ? ' is-cooling' : ''}" data-hot="${i}" tabindex="-1" aria-pressed="${on}" aria-label="${esc(q ? itemOf(q.id).name : 'Empty')}, ${(i + 1) % 10}">${q ? icon(q.id) : ''}<span class="g-slot-key" aria-hidden="true">${(i + 1) % 10}</span>${q && q.n > 1 ? `<b>${q.n > 9999 ? '9999' : q.n}</b>` : ''}</button>`; }).join('');
    if (b) this.bar();
  }
  /** What changes slowly. */
  refresh(): void {
    const { g } = this;
    this.wish();
    const { s } = g;
    const h = g.hour;
    const stall = s.hearth.level >= 2 && g.counterId > 0;
    const tide = isTide(s);
    const tk = `${s.day}:${this.clock()}:${s.weather}:${g.town.open && stallHours(h)}:${tide}:${!!g.wild.tide}`;
    if (tk !== this.keys.time) {
      this.keys.time = tk;
      const night = h >= DAY.night && h < DAY.late;
      const p = night ? (h - DAY.night) / (DAY.late - DAY.night) : h >= DAY.late ? 0 : h / DAY.night;
      this.time.innerHTML = `<span class="hw-dial${night ? ' is-night' : ''}" style="--a:${(p * 180 - 90).toFixed(0)}deg" aria-hidden="true"><i></i></span><span class="hw-when"><b>Day ${s.day}</b><span>${this.clock()} · ${esc(g.weather.name)}</span><i class="hw-season is-${seasonOf(s.day).id}">${esc(seasonOf(s.day).name)}</i>${tide ? `<em class="is-tide">${s.whole ? 'A Long Night' : g.wild.tide ? 'The Tide is here' : 'The Tide comes tonight'}</em>` : isFeast(s.day) && s.hearth.level >= 3 && h < DAY.late ? `<em>${esc(seasonOf(s.day).feast.name)}</em>` : stall && g.town.open && stallHours(h) ? '<em>The stall is open</em>' : ''}</span>`;
    }
    const purse = s.glints.toLocaleString('en-GB');
    if (this.purse.textContent !== purse) this.purse.textContent = purse;
    const list: BoonLeft[] = [s.me.food, s.me.drink, ...s.me.draughts].filter((l): l is BoonLeft => !!l);
    const bk = list.map((l) => `${l.id}${Math.ceil(l.left / 5)}`).join();
    if (bk !== this.keys.boons) { this.keys.boons = bk; this.boons.innerHTML = list.map((l) => `<span class="hw-boon" title="${esc(itemOf(l.id).name)}">${mini(l.id)}<b>${l.left >= 60 ? `${Math.floor(l.left / 60)}m` : `${Math.ceil(l.left)}s`}</b></span>`).join(''); }
  }
}
