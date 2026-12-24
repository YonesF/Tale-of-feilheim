/**
 * The windows of the Hearthwild (T-176). One page is open at a time and is written afresh whenever something in it
 * changes; what was under the hand keeps the focus. Arrows and the pad's stick go to whatever lies in that direction.
 */
import { HEARTH, MODES, PLAYER } from '../data/balance.ts';
import { ITEMS, KEEPSAKES, itemOf, type Item, type Kind } from '../data/items.ts';
import { STRATA } from '../data/lands.ts';
import { objOf, type StationId } from '../data/objects.ts';
import { PEOPLE, personOf, WANTS } from '../data/people.ts';
import { RECIPES, type Recipe } from '../data/recipes.ts';
import { tileOf, wallOf } from '../data/tiles.ts';
import { LORE } from '../gen/sites.ts';
import { add, count, send, shift, stow, tidy } from '../rules/bag.ts';
import { have, howLearned, known, make, nearlyKnown, raise, STATION_NAMES, stationsNear, times } from '../rules/craft.ts';
import { LEAN_SAYS, offer, offering } from '../rules/day.ts';
import { suitSays } from '../rules/self.ts';
import { ask, guestCount, HANDS, packPrice, packOf, priceSpan, restock, settleShelf, quickPrice, shown, stallHours, wantsIt } from '../rules/trade.ts';
import { tally, WORN, type WornSlot } from '../state.ts';
import type { Placed, Slot } from '../world.ts';
import { hintLine, esc, menuList, sign, type WidgetChange } from '../../systems/widgets.ts';
import { renderSettings } from '../../systems/pause.ts';
import { toward } from './nav.ts';
import type { Action } from '../../engine/core.ts';
import type { PadFrame } from '../../engine/gamepad.ts';
import { getSettings } from '../../../scripts/settings.ts';
import { desktop } from '../../../scripts/desktop.ts';
import type { HearthGame } from '../game.ts';
import type { Walker } from '../town.ts';
import { icon, mini, rare, socket } from './icon.ts';
import { card, KIND_NAMES } from './words.ts';
import { MapPage } from './map.ts';
import { bookPage, type BookTab } from './book.ts';
import { exportWorld } from './worlds.ts';
import { forFeast, keepFeast } from '../rules/feast.ts';
import { answerSays, pulls, RIBBONS } from '../data/ribbons.ts';
import { boardHtml, rankLine } from './board.ts';
import { askFetch, fillNote, payWage } from '../rules/ledger.ts';

type Page = 'ribbon' | 'bag' | 'craft' | 'build' | 'map' | 'book' | 'chest' | 'shelf' | 'stall' | 'trade' | 'hearth' | 'ways' | 'well' | 'table' | 'lore' | 'machine' | 'pause' | 'settings' | 'help' | 'ask' | 'keepsake' | 'name' | 'board';
const MAIN: readonly (readonly [Page, string, string])[] = [['bag', 'Bag', 'I'], ['craft', 'Make', 'O'], ['build', 'Build', 'B'], ['map', 'Map', 'M'], ['book', 'Book', 'G']];
const WORN_NAMES: Readonly<Record<WornSlot, string>> = { weapon: 'Arm', offhand: 'Off hand', helm: 'Head', cuirass: 'Body', greaves: 'Legs', charm1: 'Trinket', charm2: 'Trinket', charm3: 'Trinket' };
const GROUPS: readonly (readonly [string, string, string, (it: Item) => boolean])[] = [
  ['all', 'Everything', 'wood', () => true],
  ['tool', 'Tools', 'iron-pick', (it) => it.kind === 'tool'],
  ['arms', 'Arms', 'iron-sword', (it) => it.kind === 'weapon' || it.kind === 'ammo' || it.kind === 'offhand'],
  ['armour', 'Armour', 'iron-cuirass', (it) => it.kind === 'armour'],
  ['trinket', 'Trinkets', 'lamplighters-ring', (it) => it.kind === 'trinket'],
  ['food', 'Food', 'bread', (it) => it.kind === 'food' || it.kind === 'drink'],
  ['draught', 'Draughts', 'mending-draught', (it) => it.kind === 'draught' || it.kind === ('use' as Kind)],
  ['stuff', 'Materials', 'copper-bar', (it) => ['raw', 'part', 'seed', 'curio', 'key', 'plan'].includes(it.kind)],
  ['block', 'Blocks', 'stone-block', (it) => it.kind === 'block'],
  ['wall', 'Walls', 'plaster-wall', (it) => it.kind === 'wall'],
  ['object', 'Furnishings', 'timber-table', (it) => it.kind === 'object'],
];
const BUILD: readonly (readonly [string, string, string])[] = [['block', 'Blocks', 'stone-block'], ['walk', 'Walkways and ladders', 'plank'], ['roof', 'Roofs', 'thatch-roof'], ['wall', 'Back walls', 'plaster-wall'], ['station', 'Places to work', 'workbench'], ['store', 'Doors and stores', 'timber-chest'], ['comfort', 'Comforts', 'timber-chair'], ['light', 'Lights', 'timber-lantern'], ['garden', 'Garden', 'planter'], ['trade', 'The stall', 'counter'], ['machine', 'Machines', 'windwheel'], ['watch', 'Watch', 'bell-bow'], ['wonder', 'Wonders', 'waylight'], ['plans', 'Drawings', 'blank-plan']];
const WANT_PIC: Readonly<Record<string, string>> = { warmth: 'root-stew', light: 'timber-lantern', arms: 'iron-sword', metal: 'iron-bar', gems: 'cut-ruby', curios: 'folded-map', draughts: 'mending-draught', cloth: 'linen', furniture: 'timber-chair', garden: 'emberwheat', fish: 'silver-dace', armour: 'iron-cuirass' };
const pic = (id: string): string => (ITEMS.has(id) ? mini(id) : '<i class="hw-mini"></i>');
export const buildGroup = (it: Item): string | null => {
  if (it.grows) return null;
  if (it.tile !== undefined) { const t = tileOf(it.tile); return t.look.k === 'roof' ? 'roof' : t.look.k === 'plank' || t.look.k === 'ladder' ? 'walk' : t.look.k === 'line' ? 'machine' : 'block'; }
  if (it.wall !== undefined) return 'wall';
  if (it.object) { const c = objOf(it.object).cat; return c === 'wild' ? null : c; }
  return null;
};

export class Panels {
  mapStale = true;
  recipesStale = true;
  private page: Page | null = null;
  private body: HTMLElement | null = null;
  private readonly g: HearthGame;
  private picked: { at: string } | null = null;
  private tip = '';
  private stationOnly: StationId | null = null;
  private group = 'all';
  private search = '';
  private onlyNow = false;
  private choice = '';
  /** A thing looked at beside the recipes, because nobody here knows how to make it. */
  private look = '';
  private buildTab = 'block';
  private bookTab: BookTab = 'aims';
  private thing: Placed | null = null;
  private walker: Walker | null = null;
  private trader: 'jory' | 'caravan' = 'caravan';
  private said = 0;
  private question: { title: string; text: string; yes: string; run: () => void } | null = null;
  private mapPage: MapPage | null = null;
  private readonly hand: HTMLElement;
  private drag: { at: string; x: number; y: number; on: boolean } | null = null;
  constructor(g: HearthGame) {
    this.g = g;
    this.hand = document.createElement('div');
    this.hand.className = 'hw-hand';
    this.hand.hidden = true;
    g.ui.root.append(this.hand);
    g.ui.root.addEventListener('pointermove', (e) => { if (!this.hand.hidden) this.hand.style.translate = `${e.clientX - g.ui.root.getBoundingClientRect().left}px ${e.clientY - g.ui.root.getBoundingClientRect().top}px`; });
  }

  // ── Opening and writing ────────────────────────────────────────────────────
  private open(page: Page): void {
    const { g } = this;
    g.hands.press = false;
    g.me.sitting = false;
    this.picked = null;
    this.hand.hidden = true;
    g.input.uiCapture = true;
    if (g.ui.panelOpen && this.body) { this.page = page; this.write(true); g.sfx('turn'); return; }
    this.page = page;
    this.tip = '';
    g.ui.openPanel('<div class="hw-page"></div>', () => { this.closed(); }, (body) => { this.body = body; this.wire(body); this.write(true); });
  }
  private closed(): void {
    const { g } = this;
    this.mapPage?.stop();
    this.mapPage = null;
    this.hand.hidden = true;
    this.picked = null;
    this.page = null;
    this.abort?.abort();
    this.abort = null;
    this.body = null;
    g.input.uiCapture = false;
    g.input.clear();
    g.hands.press = false;
    g.count();
    g.goals();
    g.changedGoods();
    g.hud.held();
  }
  private abort: AbortController | null = null;
  /**
   * The first window of all used to stand still for half a second while its carving was unpacked. So while a world opens,
   * the windows are drawn once where nobody sees them.
   */
  warm(): void {
    const el = document.createElement('div');
    el.className = 'hw-warm';
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
    const page = (html: string) => `<div class="g-panel"><div class="g-panel-frame frame frame--gold"><div class="g-panel-body">${html}</div></div></div>`;
    el.innerHTML = [this.pauseHtml(), this.bagHtml(), this.craftHtml(), this.buildHtml()].map(page).join('').replace(/ id="[^"]*"/g, '');
    this.g.ui.root.append(el);
    let n = 0;
    const next = () => { if (++n > 3) el.remove(); else requestAnimationFrame(next); };
    requestAnimationFrame(next);
  }
  back(): void { if (this.page === 'settings' || this.page === 'help') { this.page = 'pause'; this.write(true); return; } if (this.picked) { this.pick(null); this.write(); return; } this.g.ui.closePanel(); }
  private write(fresh = false): void {
    const b = this.body;
    if (!b || !this.page) return;
    const was = (document.activeElement as HTMLElement | null)?.dataset?.k;
    const scrolls = fresh ? [] : [...b.querySelectorAll<HTMLElement>('[data-scroll]')].map((e) => [e.dataset.scroll!, e.scrollTop] as const);
    const top = b.scrollTop;
    if (this.page !== 'map') { this.mapPage?.stop(); this.mapPage = null; }
    b.innerHTML = this.html(this.page);
    if (!fresh) { for (const [k, y] of scrolls) { const e = b.querySelector<HTMLElement>(`[data-scroll="${k}"]`); if (e) e.scrollTop = y; } b.scrollTop = top; } else b.scrollTop = 0;
    if (this.page === 'map') { this.mapPage?.stop(); this.mapPage = new MapPage(this.g, b.querySelector<HTMLElement>('.hw-map')!); }
    const tab = was?.startsWith('tab-') ? `tab-${this.page}` : was;
    const to = (tab && b.querySelector<HTMLElement>(`[data-k="${CSS.escape(tab)}"]`)) || (fresh ? b.querySelector<HTMLElement>('[data-autofocus]') : null);
    if (to) to.focus({ preventScroll: true });
  }
  private head(kicker: string, title: string): string { return `<p class="kicker">${esc(kicker)}</p><h2 class="g-panel-title" id="g-panel-h">${esc(title)}</h2>`; }
  private tabs(): string { return `<nav class="hw-tabs" aria-label="Pages">${MAIN.map(([id, name, key]) => `<button type="button" class="btn btn--sm${this.page === id ? ' btn--primary' : ''}" data-page="${id}" data-k="tab-${id}" aria-current="${this.page === id}"${this.page === id ? ' data-autofocus' : ''}>${name}<kbd class="hw-key">${key}</kbd></button>`).join('')}</nav>`; }
  private html(p: Page): string {
    switch (p) {
      case 'bag': return this.bagHtml();
      case 'craft': return this.craftHtml();
      case 'build': return this.buildHtml();
      case 'map': return `<div class="hw-page hw-page--map">${this.tabs()}<h2 class="g-panel-title hw-vh" id="g-panel-h">Map</h2><div class="hw-map" tabindex="0" data-k="map" aria-label="Map of the land"></div></div>`;
      case 'book': return `<div class="hw-page hw-page--book">${this.tabs()}${bookPage(this.g, this.bookTab)}</div>`;
      case 'chest': return this.chestHtml();
      case 'shelf': return this.shelfHtml();
      case 'stall': return this.stallHtml();
      case 'trade': return this.tradeHtml();
      case 'hearth': return this.hearthHtml();
      case 'ways': return this.waysHtml();
      case 'well': return this.wellHtml();
      case 'table': return this.tableHtml();
      case 'lore': return `<div class="hw-page hw-page--small">${this.head('Cut into the stone', 'Somebody wrote this')}<p class="hw-lore">${esc(LORE[this.said % LORE.length]!)}</p><div class="hw-row"><button type="button" class="btn" data-do="close" data-autofocus>Leave it</button></div></div>`;
      case 'machine': return this.machineHtml();
      case 'ribbon': return this.ribbonHtml();
      case 'board': return `<div class="hw-page hw-page--board">${this.head('Written small, and pinned with a thorn', 'The board')}<p class="hw-purseline"><i class="hw-coin"></i><b>${this.g.s.glints.toLocaleString('en-GB')}</b> glints</p>${boardHtml(this.g, this.infoOf(this.tip || (this.g.s.notes[0]?.id ?? '')))}</div>`;
      case 'keepsake': return this.keepsakeHtml();
      case 'pause': return this.pauseHtml();
      case 'settings': return renderSettings(getSettings(), 'sound', this.g.s.name).replace('data-pause="back"', 'data-do="back"');
      case 'help': return this.helpHtml();
      case 'ask': { const q = this.question!; return `<div class="hw-page hw-page--small">${this.head(this.g.s.name, q.title)}<p>${esc(q.text)}</p><div class="hw-row"><button type="button" class="btn btn--primary" data-do="yes" data-autofocus data-k="yes">${esc(q.yes)}</button><button type="button" class="btn" data-do="close" data-k="no">Not now</button></div></div>`; }
      case 'name': return `<div class="hw-page hw-page--small">${this.head('The land is whole', 'What is it called?')}<p>It was the first to be forgotten, and it cannot remember. Somebody has to say it.</p><input class="hw-input" data-in="land" data-k="land" data-autofocus maxlength="28" value="${esc(this.g.s.land || this.g.s.name)}" aria-label="Name of the land"><div class="hw-row"><button type="button" class="btn btn--primary" data-do="land">Say it</button></div></div>`;
    }
  }

  // ── The bag ────────────────────────────────────────────────────────────────
  bag(): void { this.open('bag'); }
  private bagGrid(o: { mark?: (b: Slot) => string } = {}): string { const { bag, hot } = this.g.s.me; return `<div class="hw-grid hw-grid--ten" role="group" aria-label="Bag">${bag.map((b, i) => socket(`bag:${i}`, b, { key: i < PLAYER.hot ? String((i + 1) % 10) : '', cls: `${i === hot ? 'is-hand' : ''}${this.picked?.at === `bag:${i}` ? ' is-picked' : ''}${i < PLAYER.hot ? ' is-hot' : ''}${o.mark ? ` ${o.mark(b)}` : ''}` })).join('')}</div>`; }
  private bagHtml(): string {
    const { g } = this;
    const { s, q } = g;
    const worn = (k: WornSlot) => socket(`worn:${k}`, s.me.worn[k] ? { id: s.me.worn[k]!, n: 1 } : null, { label: WORN_NAMES[k], ghost: WORN_NAMES[k], cls: this.picked?.at === `worn:${k}` ? 'is-picked' : '' });
    const stats = [['Hearts', `${s.me.hp} of ${q.full}`], ['Ember', `${Math.round(s.me.ember)} of ${Math.round(q.most)}`], ['Guard', `${Math.round(q.guard * 100)}%`], ['Might', pctOf(q.might)], ['Digging', pctOf(q.dig)], ['Speed', pctOf(q.speed)], ['Luck', pctOf(q.luck)], ['Reach', `${(PLAYER.reach + q.reach).toFixed(1)}`]];
    return `<div class="hw-page hw-page--bag">${this.tabs()}<h2 class="g-panel-title hw-vh" id="g-panel-h">Bag</h2>
      <div class="hw-cols">
        <section class="hw-worn" aria-label="Worn"><div class="hw-wornset">${WORN.slice(0, 5).map(worn).join('')}</div><div class="hw-wornset">${WORN.slice(5).map(worn).join('')}</div>
          <dl class="hw-stats">${stats.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${q.suit ? `<p class="hw-suit">${esc(suitSays(q.suit))}</p>` : ''}</section>
        <section class="hw-mid">${this.bagGrid()}<div class="hw-row"><button type="button" class="btn btn--sm" data-do="tidy" data-k="tidy">Tidy</button><p class="hw-tipline">Click to pick up, click to put down. Right-click uses or wears a thing; Shift takes half.</p></div></section>
        <aside class="hw-info" data-info>${this.infoOf(this.tip)}</aside>
      </div></div>`;
  }
  /** What the card shows before anything has been pointed at: what lies here, or what is in the hand. */
  private atFirst(): string { if (this.page === 'build') return ''; const { me } = this.g.s; const here = (this.page === 'chest' || this.page === 'shelf' ? this.thing?.bag : null)?.find(Boolean); return (here ?? me.bag[me.hot] ?? me.bag.find(Boolean))?.id ?? ''; }
  private infoOf(asked: string): string {
    const id = asked || this.atFirst();
    if (!id || !ITEMS.has(id)) return '<p class="hw-empty">Lay your hand on a thing and it will tell you about itself.</p>';
    const it = itemOf(id);
    const acts: string[] = [];
    if (this.page === 'bag' && count(this.g.s.me.bag, id)) { if (it.slot || it.arms || it.guard) acts.push(['wear', 'Wear'].join('|')); if (['food', 'drink', 'draught', 'use', 'plan'].includes(it.kind) || it.use) acts.push('use|Use'); if (it.keepsake) acts.push('read|Look closer'); acts.push('dropit|Leave behind'); }
    return card(this.g, id, acts.length ? `<div class="hw-row">${acts.map((a) => { const [k, t] = a.split('|'); return `<button type="button" class="btn btn--sm" data-do="${k}" data-id="${id}" data-k="act-${k}">${t}</button>`; }).join('')}</div>` : '');
  }
  private slotOf(at: string): { bag: Slot[]; i: number } | null {
    const [k, n] = at.split(':');
    if (k === 'bag') return { bag: this.g.s.me.bag, i: Number(n) };
    if (k === 'chest' && this.thing?.bag) return { bag: this.thing.bag, i: Number(n) };
    return null;
  }
  private pick(at: string | null): void { this.picked = at ? { at } : null; const q = at ? this.slotOf(at) : null; const id = q ? q.bag[q.i]?.id : at?.startsWith('worn:') ? this.g.s.me.worn[at.slice(5) as WornSlot] : null; this.hand.hidden = !id || this.g.input.usingPad; if (id) this.hand.innerHTML = icon(id); }
  /** Puts what is held in one place into another. */
  private move(from: string, to: string, n = Infinity): boolean {
    const { g } = this;
    const { worn } = g.s.me;
    if (from === to) return false;
    const a = this.slotOf(from);
    const b = this.slotOf(to);
    if (a && b) {
      const id = a.bag[a.i]?.id;
      if (b.bag === this.thing?.bag && id && !this.allows(this.thing, id)) { g.sfx('deny'); return false; }
      return shift(a.bag, a.i, b.bag, b.i, n);
    }
    if (a && to.startsWith('worn:')) { const id = a.bag[a.i]?.id; const k = to.slice(5) as WornSlot; if (!id || !this.fitsWorn(itemOf(id), k)) { g.sfx('deny'); return false; } const old = worn[k]; worn[k] = id; if (--a.bag[a.i]!.n <= 0) a.bag[a.i] = null; if (old) { if (!a.bag[a.i]) a.bag[a.i] = { id: old, n: 1 }; else if (add(g.s.me.bag, old, 1)) g.drop(old, 1, g.me.cx, g.me.cy); } g.sfx('wear'); g.count(); return true; }
    if (from.startsWith('worn:') && b) { const k = from.slice(5) as WornSlot; const id = worn[k]; if (!id) return false; const at = b.bag[b.i]; if (at && !(this.fitsWorn(itemOf(at.id), k) && at.n === 1)) return false; b.bag[b.i] = { id, n: 1 }; worn[k] = at ? at.id : null; g.sfx('wear'); g.count(); return true; }
    return false;
  }
  private fitsWorn(it: Item, k: WornSlot): boolean { return k === 'weapon' ? !!it.arms : k === 'offhand' ? it.slot === 'offhand' : k.startsWith('charm') ? it.slot === 'trinket' : it.slot === k; }
  private allows(t: Placed | null, id: string): boolean { if (!t) return true; const o = objOf(t.k); if (t.d?.only && t.d.only !== id) return false; if (t.k === 'bell-bow') return itemOf(id).kind === 'ammo'; if (t.k === 'keepsake-table') return !!itemOf(id).keepsake; if (o.shows) return itemOf(id).worth > 0; return true; }
  private wear(id: string): void {
    const { g } = this;
    const it = itemOf(id);
    const i = g.s.me.bag.findIndex((b) => b?.id === id);
    if (i < 0) return;
    const { worn } = g.s.me;
    const k: WornSlot | null = it.arms ? 'weapon' : it.slot === 'trinket' ? ((['charm1', 'charm2', 'charm3'] as const).find((q) => worn[q] === id) ?? (['charm1', 'charm2', 'charm3'] as const).find((q) => !worn[q]) ?? 'charm1') : (it.slot as WornSlot | undefined) ?? null;
    if (!k) return;
    if (it.slot === 'trinket' && (['charm1', 'charm2', 'charm3'] as const).some((q) => worn[q] === id)) { g.sfx('deny'); g.hands.say('One of those is enough.'); return; }
    this.move(`bag:${i}`, `worn:${k}`);
  }

  // ── Making ─────────────────────────────────────────────────────────────────
  craft(at: StationId | null): void { this.stationOnly = at; this.group = 'all'; this.search = ''; this.look = ''; this.open('craft'); }
  private near(): Set<StationId> { const { g } = this; const c = Math.floor(g.me.cx / 16); const r = Math.floor(g.me.cy / 16); const set = stationsNear(g.w, c, r); if (this.g.home && g.power.stores) for (const t of g.homeThings) { const k = objOf(t.k).station; if (k) set.add(k); } return set; }
  private found(): Recipe[] {
    const { g } = this;
    const near = this.near();
    const bags = g.bags();
    const q = this.search.trim().toLowerCase();
    const group = GROUPS.find((k) => k[0] === this.group)![3];
    const list = RECIPES.filter((r) => { const it = itemOf(r.out); if (this.stationOnly && r.at !== this.stationOnly) return false; if (!group(it)) return false; if (q && !it.name.toLowerCase().includes(q) && !it.tags.some((t) => t.includes(q)) && !r.needs.some(([id]) => itemOf(id).name.toLowerCase().includes(q)) && !(KIND_NAMES[it.kind] ?? '').toLowerCase().includes(q)) return false; const k = known(g.s, r); if (!k && (q || !nearlyKnown(g.s, r))) return false; if (this.onlyNow && !(k && near.has(r.at) && times(bags, r) > 0)) return false; return true; });
    const rank = (r: Recipe) => (known(g.s, r) ? (g.s.favourites.includes(r.out) || g.s.wish.includes(r.out) ? 0 : near.has(r.at) && times(bags, r) > 0 ? 1 : 2) : 3);
    return list.map((r) => [rank(r), r] as const).sort((a, b) => a[0] - b[0] || itemOf(a[1].out).tier - itemOf(b[1].out).tier || itemOf(a[1].out).name.localeCompare(itemOf(b[1].out).name)).map((x) => x[1]);
  }
  private key4(r: Recipe): string { return `${RECIPES.indexOf(r)}`; }
  private craftHtml(): string {
    const { g } = this;
    const near = this.near();
    const bags = g.bags();
    const list = this.found();
    if (!list.some((r) => this.key4(r) === this.choice)) this.choice = list.length ? this.key4(list[0]!) : '';
    const total = RECIPES.filter((r) => known(g.s, r)).length;
    return `<div class="hw-page hw-page--craft">${this.tabs()}<h2 class="g-panel-title hw-vh" id="g-panel-h">Make</h2>
      <div class="hw-cols">
        <nav class="hw-groups" aria-label="Kinds">${GROUPS.map(([id, name, p]) => `<button type="button" class="hw-group${this.group === id ? ' is-on' : ''}" data-group="${id}" data-k="g-${id}" aria-pressed="${this.group === id}">${pic(p)}<span>${name}</span></button>`).join('')}</nav>
        <section class="hw-mid"><div class="hw-row hw-find"><input class="hw-input" type="search" data-in="search" data-k="search" placeholder="Search by name or by what it needs" value="${esc(this.search)}" aria-label="Search">${this.stationOnly ? `<button type="button" class="btn btn--sm btn--primary" data-do="anystation" data-k="anystation">At ${esc(STATION_NAMES[this.stationOnly])} ${sign('close')}</button>` : ''}<button type="button" class="btn btn--sm${this.onlyNow ? ' btn--primary' : ''}" data-do="onlynow" data-k="onlynow" aria-pressed="${this.onlyNow}">Can make now</button></div>
          <div class="hw-list kit-scroll" data-scroll="recipes"><div class="hw-grid" data-pad-scroll>${list.slice(0, 400).map((r) => { const k = known(g.s, r); const can = k && near.has(r.at) && times(bags, r) > 0; const id = this.key4(r); return `<button type="button" class="g-islot hw-slot hw-recipe${can ? ' is-ready' : k ? ' is-short' : ' is-dark'}${k ? rare(r.out) : ''}${this.choice === id ? ' is-chosen' : ''}" data-recipe="${id}" data-k="r-${id}" aria-label="${esc(k ? itemOf(r.out).name : 'Not known yet')}${can ? '' : ', cannot be made here now'}">${icon(r.out)}${r.n > 1 && k ? `<b>${r.n}</b>` : ''}${g.s.favourites.includes(r.out) ? `<span class="hw-fav">${sign('star')}</span>` : ''}</button>`; }).join('') || '<p class="hw-empty">Nothing by that name that you know of.</p>'}</div></div>
          <p class="hw-tipline">${total} of ${RECIPES.length} known. A recipe shows itself once you have held everything it asks for.</p></section>
        <aside class="hw-info">${this.recipeHtml(near, bags)}</aside>
      </div></div>`;
  }
  private recipeHtml(near: ReadonlySet<StationId>, bags: Slot[][]): string {
    const { g } = this;
    if (this.look) return card(g, this.look, `<div class="hw-row"><button type="button" class="btn btn--sm" data-do="unlook" data-k="unlook">Back to the recipe</button></div>`);
    const r = RECIPES[Number(this.choice)];
    if (!r || this.choice === '') return '';
    if (!known(g.s, r)) return `<div class="hw-card"><span class="hw-card-pic is-dark">${icon(r.out, true)}</span><p class="hw-card-name">Not yet</p><p class="hw-card-note">${esc(howLearned(r) ?? 'You have held some of what it asks for, but not all.')}</p><ul class="hw-needs">${r.needs.map(([id, n]) => { const k = g.s.known.includes(id); return `<li>${k ? mini(id) : '<i class="hw-mini hw-mini--dark">?</i>'}<span>${k ? esc(itemOf(id).name) : 'Something you have never held'}</span><b>${n}</b></li>`; }).join('')}</ul></div>`;
    const most = times(bags, r);
    const here = near.has(r.at);
    const row = `<ul class="hw-needs">${r.needs.map(([id, n]) => { const q = have(bags, id); return `<li class="${q >= n ? 'is-had' : 'is-lacking'}"><button type="button" class="hw-need" data-find="${id}" data-tip="${id}" data-k="need-${id}" title="Where does it come from?">${mini(id)}<span>${esc(itemOf(id).name)}</span></button><b>${q > 9999 ? '9999+' : q} / ${n}</b></li>`; }).join('')}</ul><p class="hw-at${here ? ' is-here' : ''}">${r.at === 'hand' ? 'Made with your own hands, wherever you stand' : `${here ? 'Made here, at ' : 'You need to stand by '}${esc(STATION_NAMES[r.at])}`}.</p>`;
    const btn = (n: number, t: string) => `<button type="button" class="btn btn--sm${n === 1 ? ' btn--primary' : ''}" data-make="${n}" data-k="make-${t}"${here && most >= n && n > 0 ? '' : ' disabled'}>${t}</button>`;
    return card(g, r.out, `${row}<div class="hw-row">${btn(1, 'Make')}${btn(5, 'Five')}${btn(Math.min(most, 50), 'All')}<button type="button" class="btn btn--sm btn--icon" data-do="fav" data-id="${r.out}" data-k="fav" aria-pressed="${g.s.favourites.includes(r.out)}" aria-label="Keep at the top" title="Keep at the top">${sign('star')}</button>${this.wishButton(r.out)}</div>`, true);
  }
  private wishButton(id: string): string { const on = this.g.s.wish.includes(id); return `<button type="button" class="btn btn--sm" data-do="wish" data-id="${id}" data-k="wish" aria-pressed="${on}" title="What it still needs stands at the edge of the glass while you gather">${on ? 'Let go of it' : 'Keep in sight'}</button>`; }
  /** Turns to how a thing is made, or if nobody here knows, to where it is found. */
  private seek(id: string): void {
    const { g } = this;
    const { s } = g;
    const near = this.near();
    const all = RECIPES.map((k, i) => [k, i] as const).filter(([k]) => k.out === id && known(s, k));
    const r = (all.find(([k]) => near.has(k.at)) ?? all[0])?.[1] ?? -1;
    this.look = '';
    if (r < 0) { if (this.page !== 'craft') { this.tip = id; this.write(); return; } this.look = id; g.sfx('move'); this.write(); return; }
    this.stationOnly = null; this.group = 'all'; this.search = ''; this.onlyNow = false; this.choice = String(r);
    if (this.page !== 'craft') { this.pick(null); this.page = 'craft'; g.sfx('turn'); this.write(true); } else { g.sfx('move'); this.write(); }
    this.body?.querySelector(`[data-recipe="${r}"]`)?.scrollIntoView({ block: 'center' });
  }
  private doMake(n: number): void {
    const { g } = this;
    const r = RECIPES[Number(this.choice)];
    if (!r) return;
    let made = 0;
    let why = '';
    for (let i = 0; i < n; i++) { const q = make(g.s, r, g.bags(), this.near(), g.power); if (typeof q === 'string') { why = q; break; } made += q.n; }
    if (!made) { g.sfx('deny'); g.hands.say(why); return; }
    g.sfx(r.at === 'anvil' || r.at === 'deepforge' || r.at === 'furnace' ? 'metal' : r.at === 'cookfire' ? 'fire' : r.at === 'alembic' ? 'undertow' : 'bolt');
    g.first(`made:${r.out}`);
    this.g.hud.got(r.out, made);
    const k = g.s.wish.indexOf(r.out);
    if (k >= 0) { g.s.wish.splice(k, 1); g.hud.wish(); }
    g.count();
    g.goals();
    this.write();
  }
  /** How a thing to build with would be made out of what is at hand; at home every workshop of the house counts. */
  private maker(id: string): { r: Recipe; near: Set<StationId>; bags: Slot[][] } | null {
    const { g } = this;
    const near = this.near();
    if (g.home) for (const t of g.homeThings) { const k = objOf(t.k).station; if (k) near.add(k); }
    const bags = g.bags();
    const r = RECIPES.find((q) => q.out === id && known(g.s, q) && near.has(q.at) && times(bags, q) > 0);
    return r ? { r, near, bags } : null;
  }
  /** How many more of a thing could be made while building. */
  makeable(id: string): number { const m = this.maker(id); return m ? times(m.bags, m.r) * m.r.n : 0; }
  /** Makes one lot of a thing while building, if all it asks for is at hand. */
  autoMake(id: string): boolean { const m = this.maker(id); return !!m && typeof make(this.g.s, m.r, m.bags, m.near, this.g.power) !== 'string'; }

  // ── Building ───────────────────────────────────────────────────────────────
  build(): void { this.open('build'); }
  private canBuild(it: Item): boolean { const { g } = this; const bags = g.bags(); return have(bags, it.id) > 0 || RECIPES.some((r) => r.out === it.id && known(g.s, r)); }
  private buildList(group: string): Item[] { return [...ITEMS.values()].filter((it) => buildGroup(it) === group && this.canBuild(it)); }
  sameKind(id: string | null): string[] { if (!id) return []; const k = buildGroup(itemOf(id)); const bags = this.g.bags(); return k ? this.buildList(k).filter((it) => have(bags, it.id) > 0 || it.id === id).map((it) => it.id) : []; }
  private buildHtml(): string {
    const { g } = this;
    const bags = g.bags();
    const near = this.near();
    for (const t of g.homeThings) { const k = objOf(t.k).station; if (k && g.home) near.add(k); }
    const list = this.buildTab === 'plans' ? [] : this.buildList(this.buildTab);
    const can = (it: Item) => RECIPES.some((r) => r.out === it.id && known(g.s, r) && near.has(r.at) && times(bags, r) > 0);
    const cards = list.map((it) => { const n = have(bags, it.id); const ok = n > 0 || can(it); return `<button type="button" class="hw-build${ok ? '' : ' is-short'}" data-buildit="${it.id}" data-tip="${it.id}" data-k="b-${it.id}">${icon(it.id)}<span class="hw-build-name">${esc(it.name)}</span><b>${n || (ok ? 'make' : '0')}</b></button>`; }).join('');
    const plans = `<div class="hw-row"><button type="button" class="btn btn--sm btn--primary" data-do="newplan" data-k="newplan">Draw a new one</button><p class="hw-tipline">Drag a frame round something you built. The drawing can be set down again anywhere, as far as your stores reach.</p></div>${g.s.blueprints.map((p, i) => { const need = new Map<string, number>(); const put = (id: string | null) => { if (id) need.set(id, (need.get(id) ?? 0) + 1); }; p.tiles.forEach((n) => { if (n) put(tileOf(n).drop); }); p.walls.forEach((n) => { if (n) put(wallOf(n).drop); }); p.things.forEach((t) => put(t.k)); const lack = [...need].filter(([id, n]) => have(bags, id) < n); return `<div class="hw-plan"><input class="hw-input" data-in="plan:${i}" data-k="plan-${i}" value="${esc(p.name)}" maxlength="24" aria-label="Name of the drawing"><span>${p.w} × ${p.h}, ${[...need.values()].reduce((a, b) => a + b, 0)} pieces</span><span class="hw-plan-need">${lack.length ? `Still wanting ${lack.slice(0, 5).map(([id, n]) => `${mini(id)}${n - have(bags, id)}`).join(' ')}` : 'You have everything for it.'}</span><button type="button" class="btn btn--sm btn--primary" data-plan="${i}" data-k="pl-${i}">Set it down</button><button type="button" class="btn btn--sm btn--danger" data-planoff="${i}" data-k="po-${i}">Burn it</button></div>`; }).join('')}`;
    return `<div class="hw-page hw-page--build">${this.tabs()}<h2 class="g-panel-title hw-vh" id="g-panel-h">Build</h2>
      <div class="hw-cols">
        <nav class="hw-groups" aria-label="Kinds">${BUILD.map(([id, name, p]) => `<button type="button" class="hw-group${this.buildTab === id ? ' is-on' : ''}" data-build="${id}" data-k="bt-${id}" aria-pressed="${this.buildTab === id}">${pic(p)}<span>${name}</span></button>`).join('')}</nav>
        <section class="hw-mid"><div class="hw-list kit-scroll" data-scroll="build">${this.buildTab === 'plans' ? plans : `<div class="hw-builds">${cards || '<p class="hw-empty">You know nothing of this kind yet. New things show themselves as you find what they are made of.</p>'}</div>`}</div>
          <div class="hw-row"><button type="button" class="btn btn--sm" data-do="raze" data-k="raze">Take things down</button><p class="hw-tipline">In the light you build from every chest near you, and far beyond arm’s length. All of it comes back when you take it down.</p></div></section>
        <aside class="hw-info" data-info>${this.infoOf(this.tip && list.some((q) => q.id === this.tip) ? this.tip : list[0]?.id ?? '')}</aside>
      </div></div>`;
  }

  // ── Chests, shelves and the stall ──────────────────────────────────────────
  chest(t: Placed): void { this.thing = t; this.open('chest'); }
  private chestHtml(): string {
    const t = this.thing!;
    const o = objOf(t.k);
    return `<div class="hw-page hw-page--chest">${this.head(o.tags.includes('lost') ? 'Yours' : 'Stores', o.name)}
      ${o.machine ? `<p class="hw-tipline hw-line">${esc(this.g.lineSays(t))}</p>` : ''}<div class="hw-cols"><section class="hw-mid"><div class="hw-grid hw-grid--ten hw-chest" role="group" aria-label="${esc(o.name)}">${t.bag!.map((b, i) => socket(`chest:${i}`, b, { cls: this.picked?.at === `chest:${i}` ? 'is-picked' : '' })).join('')}</div>
        <div class="hw-row"><button type="button" class="btn btn--sm btn--primary" data-do="stow" data-k="stow" data-autofocus>Put away what matches</button><button type="button" class="btn btn--sm" data-do="takeall" data-k="takeall">Take all</button><button type="button" class="btn btn--sm" data-do="tidychest" data-k="tidychest">Tidy</button>${o.tags.includes('store') && !o.tags.includes('lost') ? `<button type="button" class="btn btn--sm" data-do="only" data-k="only" aria-pressed="${!!t.d?.only}">${t.d?.only ? `Only ${esc(itemOf(String(t.d.only)).name.toLowerCase())}` : 'Keep one kind only'}</button>` : ''}</div>
        ${this.bagGrid()}</section><aside class="hw-info" data-info>${this.infoOf(this.tip)}</aside></div></div>`;
  }
  private chests(): Placed[] { const { g } = this; return [...g.w.things.values()].filter((t) => t.bag && g.lit(t) && objOf(t.k).tags.includes('store') && !objOf(t.k).tags.includes('lost')); }
  shelf(t: Placed): void { this.thing = t; this.open('shelf'); }
  private priceRow(t: Placed, i: number): string {
    const { g } = this;
    const b = t.bag![i];
    if (!b) return '';
    const it = itemOf(b.id);
    const price = Number(t.d?.[`p${i}`] ?? it.worth);
    const want = g.s.stall.wants.some((w) => wantsIt(it, w));
    const glut = !!g.s.stall.glut && wantsIt(it, g.s.stall.glut);
    const n = g.s.stall.hints[it.id] ?? 0;
    const step = Math.max(1, Math.round(it.worth * 0.06));
    if (it.keepsake) return `<li class="hw-price">${mini(b.id)}<span>${esc(it.name)}<em>Waits for whoever it belonged to</em></span></li>`;
    return `<li class="hw-price">${mini(b.id)}<span>${esc(it.name)}${b.n > 1 ? ` × ${b.n}` : ''}<em class="${want ? 'is-want' : glut ? 'is-glut' : ''}">${want ? 'They are asking for this' : glut ? 'They have had enough of this' : `Worth about ${it.worth}`}${n > 3 ? ' · seen here often lately' : ''}</em></span><span class="hw-step"><button type="button" class="btn btn--sm btn--icon" data-price="${t.id}:${i}:${-step}" data-k="pd-${t.id}-${i}" aria-label="Ask less">−</button><b><i class="hw-coin"></i>${price}</b><button type="button" class="btn btn--sm btn--icon" data-price="${t.id}:${i}:${step}" data-k="pu-${t.id}-${i}" aria-label="Ask more">+</button></span></li>`;
  }
  private shelfHtml(): string {
    const t = this.thing!;
    settleShelf(this.g.s, t);
    const o = objOf(t.k);
    return `<div class="hw-page hw-page--shelf">${this.head('The night stall', o.name)}
      <div class="hw-cols"><section class="hw-mid"><div class="hw-grid hw-shelfgrid" role="group" aria-label="${esc(o.name)}">${t.bag!.map((b, i) => socket(`chest:${i}`, b, { cls: this.picked?.at === `chest:${i}` ? 'is-picked' : '' })).join('')}</div>
        <ul class="hw-prices">${t.bag!.map((_, i) => this.priceRow(t, i)).join('') || ''}</ul>${this.bagGrid({ mark: (b) => (b && itemOf(b.id).worth ? '' : 'is-faint') })}</section>
        <aside class="hw-info" data-info>${this.infoOf(this.tip)}</aside></div></div>`;
  }
  stall(): void { this.open('stall'); }
  board(): void { this.open('board'); }
  private stallHtml(): string {
    const { g } = this;
    const { s } = g;
    const all = [...g.w.things.values()].filter((t) => objOf(t.k).shows && t.bag && g.lit(t));
    all.forEach((t) => settleShelf(s, t));
    const goods = all.filter((t) => t.bag!.some(Boolean));
    const gone = all.reduce((n, t) => n + t.bag!.filter((b, i) => !b && ITEMS.has(String(t.d?.[`w${i}`] ?? '')) && !itemOf(String(t.d![`w${i}`])).keepsake).length, 0);
    const hands = Object.values(s.folk).filter((f) => f.home).length;
    const wants = s.stall.wants.map((w) => WANTS.find((q) => q.id === w)!).filter(Boolean);
    const glut = WANTS.find((q) => q.id === s.stall.glut);
    const ready = s.hearth.level >= 2;
    const log = new Map<string, [number, number]>();
    for (const [id, n] of s.stall.log) { const q = log.get(id) ?? [0, 0]; q[0]++; q[1] += n; log.set(id, q); }
    return `<div class="hw-page hw-page--stall">${this.head('By night, the lost come by', 'The stall')}
      <div class="hw-cols"><section class="hw-stallside">
        <button type="button" class="btn ${s.stall.open ? 'btn--primary' : ''} hw-lamp" data-do="lamp" data-k="lamp" data-autofocus${ready ? '' : ' disabled'}>${s.stall.open ? 'The lamp is lit' : ready ? 'Light the lamp' : 'Needs a Hearth of level 2'}</button>
        <p class="hw-tipline">${s.stall.open ? (stallHours(g.hour) ? 'They are coming.' : 'They will come at dusk, and go before first light. You need not be here, but at the counter you earn a tenth more.') : 'Nobody comes to a dark stall.'} About ${guestCount(s, g.power, 0)} tonight.</p>
        ${rankLine(g)}<button type="button" class="btn btn--sm${s.notes.length ? ' btn--primary' : ''}" data-do="board" data-k="board">The board${s.notes.length ? `: ${s.notes.length} note${s.notes.length > 1 ? 's' : ''}` : ''}</button>
        ${wants.length ? `<h3 class="g-h">They are after</h3>` : ''}<ul class="hw-wants">${wants.map((w) => `<li>${pic(WANT_PIC[w.id] ?? '')}<span>${esc(w.says)}</span></li>`).join('')}</ul>
        ${glut ? `<h3 class="g-h">They have had enough of</h3><ul class="hw-wants is-glut"><li>${pic(WANT_PIC[glut.id] ?? '')}<span>${esc(glut.says)}</span></li></ul>` : ''}
        <h3 class="g-h">Lately sold</h3>${log.size ? `<ul class="hw-log">${[...log].slice(-9).map(([id, [n, sum]]) => `<li>${mini(id)}<span>${esc(itemOf(id).name)}${n > 1 ? ` × ${n}` : ''}</span><b>${sum}</b></li>`).join('')}</ul>` : '<p class="hw-tipline">Nothing yet.</p>'}
        ${g.at('jory') ? '<button type="button" class="btn btn--sm" data-do="jory" data-k="jory">Jory’s pack</button>' : ''}</section>
        <section class="hw-mid"><h3 class="g-h">On the shelves</h3><div class="hw-row"><button type="button" class="btn btn--sm" data-do="restock" data-k="restock"${all.length ? '' : ' disabled'}>Set out again what was sold</button>${hands >= HANDS ? `<button type="button" class="btn btn--sm${s.stall.keep ? ' btn--primary' : ''}" data-do="keepup" data-k="keepup" aria-pressed="${s.stall.keep}">${s.stall.keep ? 'Somebody does it every dusk' : 'Let somebody do it every dusk'}</button>` : ''}<p class="hw-tipline">${all.length ? `${all.reduce((n, t) => n + t.bag!.filter(Boolean).length, 0)} of ${all.reduce((n, t) => n + t.bag!.length, 0)} places are filled${gone ? `, and ${gone} stood full before` : ''}. A price holds for every shelf the thing stands on.` : 'Nothing to lay things on yet.'}</p></div><div class="hw-list kit-scroll" data-scroll="goods"><ul class="hw-prices">${goods.map((t) => t.bag!.map((_, i) => this.priceRow(t, i)).join('')).join('') || '<li class="hw-empty">The shelves are empty. Stand at a shelf to lay things on it.</li>'}</ul></div></section></div></div>`;
  }
  trade(who: 'jory' | 'caravan'): void { this.trader = who; this.open('trade'); }
  private goodsOf(): [string, number][] { const { g } = this; if (this.trader === 'caravan') return g.town.goods(); const t = g.w.things.get(g.counterId) ?? null; const key = 'pack:jory'; let q = g.s.told.find((z) => z.startsWith(`${key}:${g.s.day}:`)); if (!q) { g.s.told = g.s.told.filter((z) => !z.startsWith(key)); q = `${key}:${g.s.day}:${JSON.stringify(t?.d?.pack ? JSON.parse(String(t.d.pack)) : packOf(g.s, g.s.bells.length))}`; g.s.told.push(q); } return JSON.parse(q.slice(`${key}:${g.s.day}:`.length)) as [string, number][]; }
  private setGoods(list: [string, number][]): void { const { g } = this; if (this.trader === 'caravan') { g.town.setGoods(list); return; } g.s.told = g.s.told.filter((z) => !z.startsWith('pack:jory')); g.s.told.push(`pack:jory:${g.s.day}:${JSON.stringify(list)}`); }
  private tradeHtml(): string {
    const { g } = this;
    const list = this.goodsOf();
    return `<div class="hw-page hw-page--trade">${this.head(this.trader === 'jory' ? 'What he found on the road' : 'Here until dusk', this.trader === 'jory' ? 'Jory’s pack' : 'The Long Caravan')}
      <p class="hw-purseline"><i class="hw-coin"></i><b>${g.s.glints.toLocaleString('en-GB')}</b> glints</p>
      <div class="hw-cols"><section class="hw-mid"><h3 class="g-h">For sale</h3><div class="hw-goods">${list.map(([id, n], i) => { const p = packPrice(g.s, itemOf(id)); return `<button type="button" class="hw-good" data-buy="${i}" data-tip="${id}" data-k="buy-${i}"${n > 0 && g.s.glints >= p ? '' : ' disabled'}>${icon(id)}<span>${esc(itemOf(id).name)}</span><em>${n > 0 ? `${n} left` : 'gone'}</em><b><i class="hw-coin"></i>${p}</b></button>`; }).join('') || '<p class="hw-empty">Nothing left today.</p>'}</div>
        <h3 class="g-h">Click your things to sell one, Shift for all of them. ${this.trader === 'jory' ? 'He' : 'They'} pay half of what a thing is worth.</h3>${this.bagGrid({ mark: (b) => (b && quickPrice(itemOf(b.id)) > 0 ? '' : 'is-faint') })}</section>
        <aside class="hw-info" data-info>${this.infoOf(this.tip)}</aside></div></div>`;
  }

  // ── The Hearth ─────────────────────────────────────────────────────────────
  hearth(): void { this.open('hearth'); }
  private hearthHtml(): string {
    const { g } = this;
    const { s } = g;
    const now = HEARTH[s.hearth.level - 1]!;
    const next = HEARTH[s.hearth.level];
    const bags = g.bags();
    const folk = Object.values(s.folk).filter((f) => f.home).length;
    const why = next ? raise(s, bags, folk, false) : null;
    const o = offering(s);
    const big = Math.max(20, o.sum);
    const f = forFeast(s, bags);
    const feast = f ? `<div class="hw-feast"><span class="hw-feast-lamps" aria-hidden="true">${Array.from({ length: 11 }, (_, i) => `<i style="--c:${f.season.feast.lamps[i % 3]};--n:${i}"></i>`).join('')}</span><b>${esc(f.season.feast.name)}</b><p>${esc(f.kept ? f.season.feast.done : f.season.feast.says)}</p>${f.kept ? '' : `<button type="button" class="btn btn--sm${f.have >= f.season.feast.asks ? ' btn--primary' : ''}" data-do="feast" data-k="feast"${f.have >= f.season.feast.asks ? '' : ' disabled'}>Lay out ${f.season.feast.asks} ${esc(f.season.feast.what)}</button><em>${Math.min(f.have, 999)} at hand</em>`}</div>` : '';
    return `<div class="hw-page hw-page--hearth">${this.head(`Level ${s.hearth.level} of ${HEARTH.length} · ${now.reach} paces of light`, 'The Hearth')}<p class="hw-say">${esc(now.says)}</p>${feast}
      <div class="hw-cols"><section class="hw-raise"><h3 class="g-h">${next ? 'To make it greater' : 'It cannot grow any further'}</h3>${next ? `<ul class="hw-needs">${next.needs.map(([id, n]) => { const q = have(bags, id); return `<li class="${q >= n ? 'is-had' : 'is-lacking'}">${mini(id)}<span>${esc(itemOf(id).name)}</span><b>${q} / ${n}</b></li>`; }).join('')}${next.folk ? `<li class="${folk >= next.folk ? 'is-had' : 'is-lacking'}"><i class="hw-mini hw-mini--folk"></i><span>Neighbours</span><b>${folk} / ${next.folk}</b></li>` : ''}</ul><p class="hw-tipline">Light for ${next.reach} paces. ${esc(next.opens)}</p><button type="button" class="btn btn--primary" data-do="raise" data-k="raise" data-autofocus${why ? ' disabled' : ''}>Raise the Hearth</button>` : ''}
          <h3 class="g-h">Rooms</h3>${g.rooms.filter((q) => q.kind).length ? `<ul class="hw-roomlist">${roomLines(g)}</ul>` : '<p class="hw-tipline">No room yet that is anything in particular. The book tells what makes one.</p>'}</section>
        <section class="hw-mid"><h3 class="g-h">Lay something in the fire</h3><p class="hw-tipline">What burns tonight decides what the land gives tomorrow. The strongest leaning wins.</p>
          <ul class="hw-leans">${(['growth', 'vein', 'guest', 'wake', 'sky', 'hush'] as const).map((k) => { const v = s.hearth.fed[k] ?? 0; return `<li class="${o.lean === k ? 'is-on' : ''}" data-lean="${k}"><b>${LEAN_SAYS[k][0]}</b><span class="hw-trough"><span class="hw-fill" style="--p:${Math.min(1, v / big).toFixed(3)}"></span></span><em>${v}</em></li>`; }).join('')}</ul>
          <p class="hw-say">${o.lean ? `${esc(LEAN_SAYS[o.lean][1])} <b>${'◆'.repeat(o.force)}</b>` : 'Not enough yet for the land to notice.'}</p>${s.hearth.gives ? `<p class="hw-tipline">Today the land gives: ${LEAN_SAYS[s.hearth.gives][0].toLowerCase()}.</p>` : ''}
          ${this.bagGrid({ mark: (b) => (b && itemOf(b.id).burn > 0 && !itemOf(b.id).keepsake ? '' : 'is-faint') })}<p class="hw-tipline">Click to burn one, Shift for ten.</p></section>
        <aside class="hw-info" data-info>${this.infoOf(this.tip)}</aside></div></div>`;
  }
  ways(t: Placed): void { this.thing = t; this.open('ways'); }
  private waysHtml(): string {
    const { g } = this;
    const list = [...g.w.things.values()].filter((q) => (q.k === 'waylight' && !q.d?.out) || q.k === 'hearth');
    return `<div class="hw-page hw-page--small">${this.head('From light to light', 'Walk where you are remembered')}<ul class="hw-ways">${list.map((q, i) => { const here = q === this.thing; const d = q.c - (this.thing?.c ?? 0); return `<li><button type="button" class="btn" data-go="${q.id}" data-k="go-${q.id}"${here ? ' disabled' : ''}${!here && i < 2 ? ' data-autofocus' : ''}>${esc(q.k === 'hearth' ? 'The Hearth' : String(q.d?.name ?? `Waylight in ${g.placeOf(q.c, q.r).name}`))}<span>${here ? 'you are here' : `${Math.abs(d)} paces ${d < 0 ? 'west' : 'east'}`}</span></button></li>`; }).join('')}${this.rung()}</ul>${this.thing?.k === 'waylight' ? `<label class="hw-field">Call this one <input class="hw-input" data-in="way" data-k="way" maxlength="24" value="${esc(String(this.thing.d?.name ?? ''))}"></label>` : ''}</div>`;
  }
  /** With a room all of gatesteel the waylights reach down the Well as well. */
  private rung(): string {
    const { g } = this;
    if (!g.power['nature:gatesteel']) return '';
    return STRATA.filter((st) => g.w.landings.find((q) => q.stratum === st.id)?.rung).map((st) => `<li><button type="button" class="btn" data-land="${st.id}" data-k="land-${st.id}">${esc(st.name)}<span>a bell in the Well</span></button></li>`).join('');
  }
  well(): void { this.open('well'); }
  private wellHtml(): string {
    const { g } = this;
    return `<div class="hw-page hw-page--small">${this.head('The winch', 'The Deep Well')}<p>It stops wherever a bell has been rung.</p><ul class="hw-ways">${STRATA.map((st) => { const l = g.w.landings.find((q) => q.stratum === st.id); const on = l?.rung; return `<li><button type="button" class="btn" data-land="${st.id}" data-k="land-${st.id}"${on ? '' : ' disabled'}>${on || g.s.told.includes(`land:${st.id}`) ? esc(st.name) : 'Somewhere below'}<span>${on ? esc(st.says) : 'its bell is silent'}</span></button></li>`; }).join('')}</ul></div>`;
  }
  /** Down with the winch, or up to the first floor above. */
  private ride(id: string): void { const { g } = this; const l = g.w.landings.find((q) => q.stratum === id); if (!l) return; g.ui.closePanel(); g.sfx('bellChain'); g.jump(l.c, l.r); g.feel.shake(0.3); }

  // ── Keepsakes ──────────────────────────────────────────────────────────────
  table(): void { this.thing = this.g.w.things.get(this.g.homeThings.find((t) => t.k === 'keepsake-table')?.id ?? 0) ?? null; this.open('table'); }
  private tableHtml(): string {
    const { g } = this;
    const here = new Map<string, number>();
    for (const b of g.s.me.bag) if (b && itemOf(b.id).keepsake) here.set(b.id, b.n);
    for (const t of g.w.things.values()) if (t.bag && !objOf(t.k).tags.includes('lost')) for (const b of t.bag) if (b && itemOf(b.id).keepsake) here.set(b.id, (here.get(b.id) ?? 0) + b.n);
    for (const id of here.keys()) if (!g.s.told.includes(`read:${id}`)) g.s.told.push(`read:${id}`);
    return `<div class="hw-page hw-page--table">${this.head('Three memories make a person', 'Whose were they?')}<div class="hw-people">${PEOPLE.map((p) => { const f = g.s.folk[p.id]; const mine = KEEPSAKES.filter((k) => k[2] === p.id); const met = (f?.back ?? 0) > 0; return `<article class="hw-person${f?.home ? ' is-home' : ''}"><h3>${met ? esc(p.name) : 'Somebody'}</h3><p>${met ? `Once a ${esc(p.was)}.` : 'Not remembered yet.'}</p><div class="hw-keeps">${mine.map(([id], i) => { const back = i < (f?.back ?? 0); const got = here.has(id); return `<span class="hw-keep${back ? ' is-back' : got ? ' is-got' : ''}" data-tip="${id}" title="${esc(back || got ? itemOf(id).name : 'Not found')}">${back || got ? mini(id) : '<i class="hw-mini hw-mini--dark">?</i>'}</span>`; }).join('')}</div><p class="hw-tipline">${f?.home ? esc(p.does) : (f?.back ?? 0) >= 2 ? `Would stay, for a bedroom with a light and ${esc(p.likes.charAt(0).toLowerCase() + p.likes.slice(1))}.` : mine.some(([id]) => here.has(id)) ? 'You have something of theirs. Open the stall tonight.' : 'Nothing of theirs has been found.'}</p></article>`; }).join('')}</div></div>`;
  }
  keepsake(q: Walker): void { this.walker = q; this.open('keepsake'); }
  private keepsakeHtml(): string {
    const { g } = this;
    const q = this.walker!;
    const id = this.keepId()!;
    if (!id) return '<div class="hw-page"></div>';
    const k = itemOf(id).keepsake!;
    const p = personOf(q.who!);
    const f = g.s.folk[p.id];
    return `<div class="hw-page hw-page--small hw-page--keepsake">${this.head('One of the lost', f?.back ? p.name : 'It has seen something')}<div class="hw-keepline">${icon(id, true)}<div><p class="hw-card-name">${esc(itemOf(id).name)}</p><p>${esc(k.tells)}</p></div></div><p class="hw-say">${esc(p.says[Math.min(2, f?.back ?? 0) === 0 ? 0 : (f!.back as 1 | 2)]!)}</p>
      <div class="hw-choices"><button type="button" class="btn btn--primary" data-do="giveback" data-k="giveback" data-autofocus>Give it back<span>${(f?.back ?? 0) === 0 ? 'It will remember a little of who it was.' : (f?.back ?? 0) === 1 ? 'One more, and it may stay.' : 'The last of the three.'}</span></button><button type="button" class="btn" data-do="sellit" data-k="sellit">Sell it for ${g.town.keepsakePrice(id)}<span>It will pay whatever you ask. It will not remember.</span></button></div></div>`;
  }
  private keepId(): string | null { const { g } = this; const who = this.walker?.who; if (!who) return null; for (const b of g.s.me.bag) if (b && itemOf(b.id).keepsake?.of === who) return b.id; return shown(g.w).find((q) => q.it.keepsake?.of === who)?.it.id ?? null; }

  ribbon(t: Placed): void { this.thing = t; this.open('ribbon'); }
  private ribbonHtml(): string {
    const { g } = this;
    const t = this.thing!;
    const o = objOf(t.k);
    const now = String(t.d?.ribbon ?? '');
    const other = !!t.d?.other;
    const all = [...g.w.things.values()].filter((q) => q.d?.ribbon && q !== t);
    const pull = pulls(o);
    const says = (id: string) => { const list = all.filter((q) => q.d!.ribbon === id); if (!list.length) return 'On nothing yet'; const n = new Map<string, number>(); for (const q of list) { const k = objOf(q.k).name; n.set(k, (n.get(k) ?? 0) + 1); } return [...n].map(([k, m]) => (m > 1 ? `${m} × ${k.toLowerCase()}` : k.toLowerCase())).join(', '); };
    return `<div class="hw-page hw-page--small">${this.head('A ribbon ties two things together, however far apart', o.name)}<p class="hw-tipline">${pull ? 'What it pulls is whatever wears the same colour.' : esc(answerSays(o, other))}</p><div class="hw-ribbons">${RIBBONS.map((r) => `<button type="button" class="hw-ribbon${now === r.id ? ' is-chosen' : ''}" data-ribbon="${r.id}" data-k="rib-${r.id}" aria-pressed="${now === r.id}"${now === r.id || (!now && r.id === 'red') ? ' data-autofocus' : ''} style="--c:${r.ink}"><i aria-hidden="true"></i><b>${r.name}</b><em>${esc(says(r.id))}</em></button>`).join('')}</div><div class="hw-row">${pull ? '' : `<button type="button" class="btn btn--sm" data-ribbon="other" data-k="rib-other" aria-pressed="${other}">${other ? 'As it was' : 'The other way round'}</button>`}<button type="button" class="btn btn--sm" data-ribbon="none" data-k="rib-none"${now ? '' : ' disabled'}>Untie it</button><button type="button" class="btn btn--sm btn--primary" data-do="close" data-k="rib-done">Done</button></div></div>`;
  }
  machine(t: Placed): void { this.thing = t; this.group = 'all'; this.search = ''; this.open('machine'); }
  private machineHtml(): string {
    const { g } = this;
    const t = this.thing!;
    const list = RECIPES.map((r, i) => [r, i] as const).filter(([r]) => known(g.s, r) && ['hand', 'workbench', 'anvil', 'loom', 'tinker'].includes(r.at) && ['part', 'block', 'wall', 'ammo', 'raw', 'use'].includes(itemOf(r.out).kind));
    return `<div class="hw-page">${this.head('It never tires', objOf(t.k).name)}<p class="hw-tipline">It takes what it needs from the chests on its line and puts what it makes back into them.</p><div class="hw-list kit-scroll" data-scroll="machine"><div class="hw-grid">${list.map(([r, i]) => `<button type="button" class="g-islot hw-slot${String(t.d?.makes ?? '') === r.out ? ' is-chosen' : ''}" data-machine="${i}" data-tip="${r.out}" data-k="m-${i}" aria-label="${esc(itemOf(r.out).name)}">${icon(r.out)}</button>`).join('')}</div></div><div class="hw-row"><button type="button" class="btn btn--sm" data-do="machineoff" data-k="machineoff">Let it rest</button></div></div>`;
  }

  // ── Pausing ────────────────────────────────────────────────────────────────
  pause(): void { this.open('pause'); }
  private pauseHtml(): string {
    const { s } = this.g;
    return `<div class="g-pause" data-pause-view="main" data-nav="menu">${this.head(`${s.name} · day ${s.day} · ${MODES[s.mode].name}`, 'Paused')}${menuList('Pause menu', 'data-menu', [
      { id: 'resume', label: 'Resume', sign: 'sword' }, { id: 'book', label: 'Book', sign: 'star' }, { id: 'settings', label: 'Settings', sign: 'gear' }, { id: 'help', label: 'Controls', sign: 'cross' }, { id: 'export', label: 'Keep a copy in a file', sign: 'flag' },
      { id: 'leave', label: 'Save and leave', sign: 'gate', grave: true }, ...(desktop ? [{ id: 'quit', label: 'Save and quit to desktop', sign: 'moon', grave: true } as const] : [])], 'resume')}<p class="g-faint">Seed ${esc(s.seedText)}. Saved each minute, at every dawn and when you leave.</p></div>`;
  }
  help(): void { this.open('help'); }
  private helpHtml(): string {
    const row = (a: string, b: string) => `<li><span>${hintLine(a)}</span><b>${esc(b)}</b></li>`;
    return `<div class="hw-page hw-page--help">${this.head(this.g.s.name, 'Controls')}<div class="hw-helps">
      <section><h3 class="g-h">Going about</h3><ul>${row('A / D', 'Walk')}${row('Space', 'Jump; again in the water to swim up')}${row('W / S', 'Climb a ladder, drop through a walkway')}${row('Shift', 'Dash')}${row('E', 'Use whatever is nearest')}${row('1 / 2 / 3', 'What is in your hand; so does the wheel')}</ul></section>
      <section><h3 class="g-h">With the mouse</h3><ul>${row('Left button', 'Dig, build, eat, throw or strike with what you hold')}${row('Right button', 'Use what you point at, or strike with your arm')}${row('Middle button', 'Take the same into your hand')}</ul><p class="hw-tipline">Without a mouse, F does what the left button does and J strikes. The hand finds the nearest sensible place in front of you; hold W or S to aim up or down.</p></section>
      <section><h3 class="g-h">Books and windows</h3><ul>${row('I', 'Bag')}${row('O', 'Make things')}${row('B', 'Building book')}${row('M', 'Map')}${row('G', 'Aims, rooms, neighbours')}${row('Esc', 'Pause, or leave building')}</ul><p class="hw-tipline">Click what a recipe asks for to see where it comes from. Keep a recipe in sight, and what it still lacks stands at the edge of the glass while you gather.</p></section>
      <section><h3 class="g-h">While building</h3><ul>${row('R', 'Turn it round')}${row('Q', 'Drag out a whole area')}${row('Right button', 'Take one down')}</ul><p class="hw-tipline">Set a finer piece on a plainer one of its kind and they change places. A chest keeps what is in it, a bed keeps its sleeper.</p></section>
      <section><h3 class="g-h">On a pad</h3><ul>${row('LT', 'Use what you hold')}${row('X', 'Strike')}${row('Y', 'Use whatever is near')}${row('LB / RB', 'Change what you hold')}</ul><p class="hw-tipline">The right stick reaches further than your feet.</p></section>
      <section><h3 class="g-h">On a touch screen</h3><p class="hw-tipline">Tap or hold on the land to use what is in your hand there. Tap a chest, a door or a neighbour to use it.</p></section></div><div class="hw-row"><button type="button" class="btn btn--sm" data-do="back" data-autofocus>Back</button></div></div>`;
  }
  map(): void { this.open('map'); }
  book(tab: BookTab = 'aims'): void { this.bookTab = tab; this.open('book'); }
  lore(n: number): void { this.said = n; this.open('lore'); }
  ask(title: string, text: string, yes: string, run: () => void): void { this.question = { title, text, yes, run }; this.open('ask'); }
  nameLand(): void { this.open('name'); }

  // ── Hands on the page ──────────────────────────────────────────────────────
  private wire(body: HTMLElement): void {
    this.abort = new AbortController();
    const { signal } = this.abort;
    const { g } = this;
    const at = (e: Event) => (e.target as HTMLElement).closest?.<HTMLElement>('[data-at]') ?? null;
    body.addEventListener('pointerdown', (e) => { const s = at(e); if (!s || e.button || s.classList.contains('is-empty')) return; this.drag = { at: s.dataset.at!, x: e.clientX, y: e.clientY, on: false }; }, { signal });
    window.addEventListener('pointermove', (e) => { const d = this.drag; if (!d || d.on || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) return; if (!['bag', 'chest', 'shelf'].includes(this.page ?? '')) return; d.on = true; this.pick(d.at); }, { signal });
    window.addEventListener('pointerup', (e) => {
      const d = this.drag;
      this.drag = null;
      if (!d?.on) return;
      const to = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-at]')?.dataset.at;
      this.pick(null);
      if (to && to !== d.at && this.move(d.at, to)) g.sfx('notch');
      this.swallow = performance.now();
      this.after();
    }, { signal });
    body.addEventListener('click', (e) => this.click(e), { signal });
    body.addEventListener('contextmenu', (e) => { const s = at(e); e.preventDefault(); if (s) this.quick(s.dataset.at!); }, { signal });
    // On the way across to the card, a hand passes over other things: those do not take its place.
    let wait = 0;
    let way = { x: 0, y: 0, t: 0, over: false };
    const show = (id: string) => { this.tip = id; const box = body.querySelector<HTMLElement>('[data-info]'); if (box) box.innerHTML = this.infoOf(id); };
    const tip = (e: Event) => {
      const el = e.target as HTMLElement;
      clearTimeout(wait);
      if (el.closest?.('[data-info]')) return;
      const t = el.closest?.<HTMLElement>('[data-tip]');
      if (!t || t.dataset.tip === this.tip) return;
      const id = t.dataset.tip!;
      if (e.type === 'pointerover' && way.over && this.tip) wait = window.setTimeout(() => { if (t.isConnected) show(id); }, 170); else show(id);
    };
    body.addEventListener('pointermove', (e) => { const dt = e.timeStamp - way.t; if (dt < 24) return; const x = e.clientX - way.x; const y = e.clientY - way.y; way = { x: e.clientX, y: e.clientY, t: e.timeStamp, over: dt < 200 && x > 6 && x > Math.abs(y) * 0.8 }; }, { signal });
    signal.addEventListener('abort', () => clearTimeout(wait));
    body.addEventListener('pointerover', tip, { signal });
    body.addEventListener('focusin', tip, { signal });
    body.addEventListener('input', (e) => {
      const i = e.target as HTMLInputElement;
      const k = i.dataset.in;
      if (!k) return;
      if (k === 'search') { this.search = i.value; const pos = i.selectionStart; this.write(); const n = body.querySelector<HTMLInputElement>('[data-in="search"]'); n?.focus(); if (n && pos !== null) n.setSelectionRange(pos, pos); } else if (k === 'way' && this.thing) (this.thing.d ??= {}).name = i.value.slice(0, 24) || 'Waylight';
      else if (k.startsWith('plan:')) { const p = g.s.blueprints[Number(k.slice(5))]; if (p) p.name = i.value.slice(0, 24) || 'Plan'; } else if (k === 'land') g.s.land = i.value.slice(0, 28);
    }, { signal });
    body.closest('.g-panel')?.addEventListener('g-change', (e) => void (e as CustomEvent<WidgetChange>).detail, { signal });
  }
  private swallow = 0;
  private after(): void { this.g.hud.held(); this.g.count(); this.write(); }
  /** Right click, or Y on a pad: does the obvious thing with a slot. */
  private quick(at: string): void {
    const { g } = this;
    if (at.startsWith('worn:')) { const k = at.slice(5) as WornSlot; const id = g.s.me.worn[k]; if (!id) return; if (add(g.s.me.bag, id, 1)) { g.sfx('deny'); return; } g.s.me.worn[k] = null; g.sfx('wear'); this.after(); return; }
    const q = this.slotOf(at);
    const b = q?.bag[q.i];
    if (!q || !b) return;
    if (this.page === 'chest' || this.page === 'shelf') { const to = at.startsWith('bag') ? this.thing!.bag! : g.s.me.bag; if (at.startsWith('bag') && !this.allows(this.thing, b.id)) { g.sfx('deny'); return; } if (send(q.bag, q.i, to)) g.sfx('notch'); else g.sfx('deny'); this.after(); return; }
    if (this.page !== 'bag') return;
    const it = itemOf(b.id);
    if (it.arms || it.slot) { this.wear(b.id); this.after(); return; }
    if (it.keepsake) { g.ui.closePanel(); g.readKeepsake(b.id); return; }
    if (['food', 'drink', 'draught', 'use', 'plan'].includes(it.kind) || it.use) { this.use(b.id); }
  }
  private use(id: string): void {
    const { g } = this;
    const it = itemOf(id);
    // What has to be aimed is taken in the hand; the rest works where one stands.
    if (it.use && ['throw-fire', 'throw-frost', 'blast', 'grapple'].includes(it.use)) { const i = g.s.me.bag.findIndex((b) => b?.id === id); shift(g.s.me.bag, i, g.s.me.bag, g.s.me.hot); g.ui.closePanel(); return; }
    g.hands.cool = 0;
    if (it.use === 'home' || it.use?.startsWith('chart')) g.ui.closePanel();
    if (!g.hands.spend(it)) g.sfx('deny');
    this.after();
  }
  private click(e: MouseEvent): void {
    const { g } = this;
    const { s } = g;
    const t = e.target as HTMLElement;
    const on = <K extends string>(k: K) => t.closest<HTMLElement>(`[data-${k}]`);
    let q: HTMLElement | null;
    if (performance.now() - this.swallow < 60) return;
    if ((q = on('menu'))) { this.menu(q.dataset.menu!); return; }
    if ((q = on('page'))) { const p = q.dataset.page as Page; if (p === 'craft') this.stationOnly = null; this.page = p; this.pick(null); g.sfx('turn'); this.write(true); return; }
    if ((q = on('group'))) { this.group = q.dataset.group!; g.sfx('move'); this.write(); return; }
    if ((q = on('build'))) { this.buildTab = q.dataset.build!; g.sfx('move'); this.write(); return; }
    if ((q = on('booktab'))) { this.bookTab = q.dataset.booktab as BookTab; g.sfx('move'); this.write(); return; }
    if ((q = on('recipe'))) { if (this.choice === q.dataset.recipe && e.detail > 1) this.doMake(1); else { this.choice = q.dataset.recipe!; this.look = ''; g.sfx('move'); this.write(); } return; }
    if ((q = on('find') ?? on('into'))) { this.seek((q.dataset.find ?? q.dataset.into)!); return; }
    if ((q = on('make'))) { this.doMake(Number(q.dataset.make)); return; }
    if ((q = on('buildit'))) { const id = q.dataset.buildit!; g.ui.closePanel(); g.setBuild({ mode: 'place', item: id, field: g.hands.build?.field ?? false, drag: null, paste: null }); return; }
    if ((q = on('planoff'))) { s.blueprints.splice(Number(q.dataset.planoff), 1); g.sfx('fire'); this.write(); return; }
    if ((q = on('plan'))) { const p = s.blueprints[Number(q.dataset.plan)]!; g.ui.closePanel(); g.setBuild({ mode: 'paste', item: null, field: false, drag: null, paste: p }); return; }
    if ((q = on('price'))) { const [id, i, d] = q.dataset.price!.split(':').map(Number); const h = g.w.things.get(id!); const b = h?.bag?.[i!]; if (!h || !b) return; const it = itemOf(b.id); const [a, z] = priceSpan(it); const was = Number(h.d?.[`p${i}`] ?? it.worth); settleShelf(s, h); ask(s, g.w, it.id, Math.max(a, Math.min(z, was + d! * (e.shiftKey ? 4 : 1)))); g.sfx('notch'); this.write(); return; }
    if ((q = on('buy'))) { const list = this.goodsOf(); const row = list[Number(q.dataset.buy)]; if (!row) return; const p = packPrice(s, itemOf(row[0])); if (row[1] < 1 || s.glints < p) { g.sfx('deny'); return; } if (add(s.me.bag, row[0], 1)) { g.sfx('deny'); g.hands.say('Your bag is full.'); return; } s.glints -= p; row[1]--; this.setGoods(list); if (!s.known.includes(row[0])) s.known.push(row[0]); g.sfx('pay'); tally(s, 'bought'); g.first('buy'); this.write(); return; }
    if ((q = on('fetch'))) { const id = q.dataset.fetch!; const no = askFetch(s, id, e.shiftKey ? 10 : 1); if (no) { g.sfx('deny'); g.hands.say(no); } else g.sfx('pay'); this.write(); return; }
    if ((q = on('go'))) { const w = g.w.things.get(Number(q.dataset.go)); g.ui.closePanel(); if (w) g.jump(w.c + Math.floor(objOf(w.k).w / 2), w.r + objOf(w.k).h - 1); return; }
    if ((q = on('land'))) { this.ride(q.dataset.land!); return; }
    if ((q = on('ribbon'))) { const t = this.thing!; const k = q.dataset.ribbon!; const now = t.d?.ribbon ? String(t.d.ribbon) : null; if (k === 'other') g.mech.tie(t, now, !t.d?.other); else if (k === 'none') g.mech.tie(t, null); else { g.mech.tie(t, k, !!t.d?.other); g.first('ribbon'); } g.sfx('notch'); g.changed(); this.write(); return; }
    if ((q = on('machine'))) { const r = RECIPES[Number(q.dataset.machine)]!; const m = this.thing!; (m.d ??= {}).makes = r.out; m.d.off = false; g.sfx('bolt'); g.changed(); this.write(); return; }
    if ((q = on('at'))) { this.slot(q.dataset.at!, e.shiftKey); return; }
    if ((q = on('do'))) this.act(q.dataset.do!, q.dataset.id ?? '');
  }
  private slot(at: string, all: boolean): void {
    const { g } = this;
    const { s } = g;
    const q = this.slotOf(at);
    const b = q?.bag[q.i] ?? null;
    if (this.page === 'hearth') { if (!b) return; const it = itemOf(b.id); if (!it.burn || it.keepsake) { g.sfx('deny'); return; } const n = Math.min(b.n, all ? 10 : 1); offer(s, b.id, n); if ((b.n -= n) <= 0) q!.bag[q!.i] = null; g.sfx('fire'); const h = g.hearthAt(); if (h) g.burst(h.x, h.y, 14, ['#ffe9a8', '#ff8a34'], 60, 60); this.write(); return; }
    if (this.page === 'trade') { if (!b) return; const p = quickPrice(itemOf(b.id)); if (p < 1 || itemOf(b.id).keepsake) { g.sfx('deny'); return; } const n = all ? b.n : 1; s.glints += p * n; tally(s, 'earned', p * n); if ((b.n -= n) <= 0) q!.bag[q!.i] = null; g.sfx('pay'); this.write(); return; }
    if (this.picked) { const from = this.picked.at; this.pick(null); if (from !== at && this.move(from, at)) g.sfx(at.startsWith('worn') ? 'wear' : 'notch'); this.after(); return; }
    if (at.startsWith('worn:') ? !s.me.worn[at.slice(5) as WornSlot] : !b) return;
    if (all && q && b && b.n > 1) { const k = q.bag.findIndex((z) => z === null); if (k >= 0) { shift(q.bag, q.i, q.bag, k, Math.floor(b.n / 2)); g.sfx('notch'); this.after(); } return; }
    if (all) { this.quick(at); return; }
    this.pick(at);
    g.sfx('move');
    this.write();
  }
  private act(what: string, id: string): void {
    const { g } = this;
    const { s } = g;
    const t = this.thing;
    switch (what) {
      case 'close': g.ui.closePanel(); return;
      case 'back': this.back(); return;
      case 'yes': { const run = this.question!.run; g.ui.closePanel(); run(); return; }
      case 'tidy': tidy(s.me.bag, PLAYER.hot); g.sfx('notch'); this.after(); return;
      case 'tidychest': tidy(t!.bag!); g.sfx('notch'); this.write(); return;
      case 'stow': { const n = stow(s.me.bag, t!.bag!, PLAYER.hot); g.sfx(n ? 'chest' : 'deny'); this.after(); return; }
      case 'takeall': t!.bag!.forEach((_, i) => send(t!.bag!, i, s.me.bag)); g.sfx('chest'); this.after(); return;
      case 'only': { const d = (t!.d ??= {}); if (d.only) delete d.only; else { const b = t!.bag!.find(Boolean); if (!b) { g.sfx('deny'); return; } d.only = b.id; } g.sfx('notch'); this.write(); return; }
      case 'wear': this.wear(id); this.after(); return;
      case 'use': this.use(id); return;
      case 'read': g.ui.closePanel(); g.readKeepsake(id); return;
      case 'dropit': { const i = s.me.bag.findIndex((b) => b?.id === id); if (i < 0) return; const b = s.me.bag[i]!; if (id === 'hearth' || itemOf(id).keepsake) { g.sfx('deny'); g.hands.say('Not that.'); return; } s.me.bag[i] = null; g.drops.push({ id, n: b.n, x: g.me.cx + g.me.facing * 26, y: g.me.cy, vx: g.me.facing * 70, vy: -60, t: -1.2, px: g.me.cx, py: g.me.cy }); g.sfx('notch'); this.after(); return; }
      case 'unlook': this.look = ''; g.sfx('move'); this.write(); return;
      case 'wish': { const i = s.wish.indexOf(id); if (i >= 0) s.wish.splice(i, 1); else { s.wish.push(id); if (s.wish.length > 3) s.wish.shift(); } g.sfx('notch'); g.hud.wish(); this.write(); return; }
      case 'fav': { const i = s.favourites.indexOf(id); if (i >= 0) s.favourites.splice(i, 1); else s.favourites.push(id); g.sfx('notch'); this.write(); return; }
      case 'onlynow': this.onlyNow = !this.onlyNow; g.sfx('notch'); this.write(); return;
      case 'anystation': this.stationOnly = null; g.sfx('notch'); this.write(); return;
      case 'raze': g.ui.closePanel(); g.setBuild({ mode: 'raze', item: null, field: false, drag: null, paste: null }); return;
      case 'newplan': g.ui.closePanel(); g.setBuild({ mode: 'copy', item: null, field: true, drag: null, paste: null }); return;
      case 'lamp': s.stall.open = !s.stall.open; g.sfx(s.stall.open ? 'kindle' : 'ash'); g.music(); this.write(); return;
      case 'jory': this.trade('jory'); return;
      case 'feast': {
        const done = keepFeast(s, g.bags());
        if (!done) { g.sfx('deny'); return; }
        g.ui.closePanel();
        for (const [k, n] of done.gives) g.drop(k, n, g.me.cx, g.me.cy - 18);
        g.events.feasted = 1;
        g.sfx('achievement');
        g.ui.showTitle(done.season.feast.name, done.season.feast.done, undefined, undefined, 'triumph');
        g.note('coin-purse', 'For three days everybody here works half as fast again, and sings.');
        g.first(`feast:${done.season.id}`);
        this.after();
        return;
      }
      case 'restock': { const n = restock(s, g.w, g.stores().length ? [...new Set([...g.stores(), ...this.chests()])] : this.chests(), (q) => g.lit(q)); g.sfx(n ? 'chest' : 'deny'); if (n) { g.changedGoods(); g.note('shelf-plain', `${n} thing${n > 1 ? 's' : ''} set out again.`); } else g.hands.say('There is nothing of that in the chests.'); this.write(); return; }
      case 'keepup': s.stall.keep = !s.stall.keep; g.sfx('notch'); this.write(); return;
      case 'board': this.board(); return;
      case 'wages': if (payWage(s)) { g.sfx('pay'); g.note('coin-purse', 'The wages are paid. Somebody is already whistling.'); } else g.sfx('deny'); this.write(); return;
      case 'fill': {
        const done = fillNote(s, Number(id), g.bags());
        if (!done) { g.sfx('deny'); return; }
        g.sfx('pay');
        g.hud.coin();
        const { note, rose } = done;
        if (note.gift) g.drop(note.gift[0], note.gift[1], g.me.cx, g.me.cy - 16);
        g.note(note.id, `Handed over. ${note.pay} glints${note.gift ? `, and ${itemOf(note.gift[0]).name.toLowerCase()}` : ''}.`);
        if (rose) g.sfx('levelup');
        g.first('note');
        this.after();
        return;
      }
      case 'raise': {
        const folk = Object.values(s.folk).filter((f) => f.home).length;
        const no = raise(s, g.bags(), folk, true);
        if (no) { g.sfx('deny'); return; }
        g.ui.closePanel();
        g.read();
        const h = g.hearthAt()!;
        g.sfx('levelup');
        g.feel.shake(0.6);
        for (let i = 0; i < 4; i++) g.burst(h.x, h.y - i * 10, 26, ['#ffe9a8', '#ffb45e', '#ff8a34', '#ffffff'], 90 + i * 40, 70);
        const now = HEARTH[s.hearth.level - 1]!;
        g.ui.showTitle(`A Hearth of ${s.hearth.level}`, now.opens, now.says, undefined, 'triumph');
        g.first(`level:${s.hearth.level}`);
        g.goals();
        void g.save();
        return;
      }
      case 'giveback': { const k = this.keepId(); const w = this.walker!; g.ui.closePanel(); if (k) g.town.give(w, k); return; }
      case 'sellit': { const k = this.keepId(); const w = this.walker!; g.ui.closePanel(); if (k) g.town.sellTo(w, k); return; }
      case 'machineoff': (t!.d ??= {}).off = true; delete t!.d!.makes; g.sfx('notch'); this.write(); return;
      case 'land': { s.land = s.land.trim() || s.name; g.ui.closePanel(); g.ui.showTitle(s.land, 'It says it back to itself, very quietly.', 'The land is whole', undefined, 'triumph'); void g.save(); return; }
      default:
    }
  }
  private menu(id: string): void {
    const { g } = this;
    if (id === 'resume') g.ui.closePanel();
    else if (id === 'book') this.book();
    else if (id === 'settings' || id === 'help') { this.page = id; g.sfx('select'); this.write(true); } else if (id === 'export') { void g.save().then(() => exportWorld(g.w, g.s)); g.ui.closePanel(); g.note('folded-map', 'A copy of this world is in your downloads.'); } else if (id === 'leave') { g.ui.closePanel(); void g.leave(); } else if (id === 'quit') { g.ui.closePanel(); void g.leave(true); }
  }

  // ── Keys and pad ───────────────────────────────────────────────────────────
  /** The key of an open page shuts it, that of another turns to it. */
  private swap(to: Page): boolean { if (!MAIN.some((m) => m[0] === this.page) && this.page !== 'chest' && this.page !== 'shelf') return false; if (this.page === to || this.page === 'chest' || this.page === 'shelf') this.g.ui.closePanel(); else { if (to === 'craft') this.stationOnly = null; this.pick(null); this.page = to; this.write(true); this.g.sfx('turn'); } return true; }
  /** The keys that open and shut windows, whatever they are bound to. */
  meta(a: Action): void { if (a === 'back') this.back(); else if (a === 'bag') this.swap('bag'); else if (a === 'map') this.swap('map'); else if (a === 'tree') this.swap('build'); }
  /** True when the key was the page's own. */
  key(e: KeyboardEvent): boolean {
    const el = e.target as HTMLElement;
    const typing = el instanceof HTMLInputElement && el.type !== 'range';
    if (!typing && !e.ctrlKey && !e.metaKey) {
      const to = ({ KeyO: 'craft', KeyB: 'build', KeyG: 'book' } as Record<string, Page>)[e.code];
      if (to && !e.repeat) return this.swap(to);
      const n = e.code === 'Digit0' ? 9 : /^Digit[1-9]$/.test(e.code) ? Number(e.code.slice(5)) - 1 : -1;
      if (n >= 0 && this.page === 'bag') { const at = (document.querySelector('.hw-slot:hover') as HTMLElement | null)?.dataset.at ?? (document.activeElement as HTMLElement | null)?.dataset.at; if (at?.startsWith('bag:')) { this.move(at, `bag:${n}`); this.g.sfx('notch'); this.after(); return true; } }
    }
    if (this.page === 'pause' || this.page === 'settings') return false;
    if (typing && ['ArrowLeft', 'ArrowRight'].includes(e.key)) return false;
    const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!dir) return false;
    if (this.page === 'map') { if (el.dataset.k === 'map' && this.mapPage) { this.mapPage.nudge(dir[0], dir[1]); return true; } }
    this.toward(dir[0], dir[1]);
    return true;
  }
  private toward(x: number, y: number): void { const frame = this.body?.closest<HTMLElement>('.g-panel-frame'); if (frame) toward(frame, x, y, this.body); }
  padKey(f: PadFrame): boolean {
    if (this.page === 'pause' || this.page === 'settings') return false;
    if ((f.pressed.has('lb') || f.pressed.has('rb')) && MAIN.some((m) => m[0] === this.page)) { const i = MAIN.findIndex((m) => m[0] === this.page); this.page = MAIN[(i + (f.pressed.has('rb') ? 1 : -1) + MAIN.length) % MAIN.length]![0]; this.write(true); this.g.sfx('turn'); return true; }
    const now = document.activeElement as HTMLElement | null;
    if (f.pressed.has('y') || f.pressed.has('x')) { const at = now?.dataset?.at; if (at) this.quick(at); return true; }
    if (f.nav) { const [x, y] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[f.nav] as [number, number]; if (this.page === 'map' && now?.dataset?.k === 'map') this.mapPage?.nudge(x, y); else this.toward(x, y); return true; }
    if (f.pressed.has('a') && now?.dataset?.k) { now.click(); return true; }
    if (f.state.ry && this.body) { const l = this.body.querySelector<HTMLElement>('.hw-list') ?? this.body; l.scrollTop += f.state.ry * 900 * f.dt; return true; }
    return false;
  }
}
const pctOf = (n: number): string => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(n * 100))}%`;
function roomLines(g: HearthGame): string {
  const list = g.rooms.filter((q) => q.kind);
  return list.map((q) => bookRoom(g, q.kind!, q.grade, q.comfort)).join('');
}
import { roomKind, roomSays, GRADE_NAMES } from '../data/rooms.ts';
function bookRoom(g: HearthGame, kind: string, grade: number, comfort: number): string { void g; const k = roomKind(kind); return `<li><b>${esc(k.name)}</b><em>${GRADE_NAMES[grade]}, comfort ${comfort}</em><span>${esc(roomSays(k, grade))}</span></li>`; }
