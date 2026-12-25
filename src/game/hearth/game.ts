/**
 * The Hearthwild (T-176): the sandbox's own game. It shares the story's engine, sounds, windows and wanderer, and nothing
 * of its rules, tables or save: this folder never reads or writes the journey (tests/hearth-apart.test.ts).
 */
import { Input, Loop, Particles, Renderer, type Action } from '../engine/core.ts';
import { Feel } from '../engine/feel.ts';
import { padActions, usePads, type PadFrame } from '../engine/gamepad.ts';
import { hotbarIndex, primaryKey } from '../engine/keybinds.ts';
import type { HeroLook } from '../data/looks.ts';
import { GameUI } from '../systems/ui.ts';
import { applySettingChange } from '../systems/pause.ts';
import type { WidgetChange } from '../systems/widgets.ts';
import { wantMusic } from '../../scripts/music/player.ts';
import { getSettings, onSettingsChange, reducedMotion, shakeAllowed } from '../../scripts/settings.ts';
import { ambienceGraph, sfx, wantAmbient, type Sfx } from '../../scripts/sound.ts';
import { DAY, EMBER, HEARTH, MODES, PLAYER, hearthStage } from './data/balance.ts';
import { seasonOf } from './data/year.ts';
import { GOALS, MILES } from './data/goals.ts';
import { ITEMS, itemOf, type Item } from './data/items.ts';
import { landN, placeAt, STRATA } from './data/lands.ts';
import { LOOT, SURE } from './data/loot.ts';
import { objOf } from './data/objects.ts';
import { personOf } from './data/people.ts';
import { roomKind } from './data/rooms.ts';
import { chipColors, Hands } from './hands.ts';
import { Wanderer } from './player.ts';
import { add, count, take, slotFor } from './rules/bag.ts';
import { acquaint, storesNear } from './rules/craft.ts';
import { dawn, growCrops, isTide, reap } from './rules/day.ts';
import { asks, feed, grow, offerable, waits, wants } from './rules/fire.ts';
import { Memory } from './rules/light.ts';
import { gauge, readNets, run, type LineAir, type Net } from './rules/lines.ts';
import { powers, readRooms } from './rules/rooms.ts';
import { RANKS } from './data/ledger.ts';
import { rankNo, together } from './rules/ledger.ts';
import { statsOf, type Stats } from './rules/self.ts';
import { Water } from './rules/water.ts';
import { open, unlock, type Part } from './rules/unfold.ts';
import { WEATHER, type Weather } from './rules/weather.ts';
import { folkOf, hour, isNight, roll, skyLight, tally, type Realm, type Room } from './state.ts';
import { Soundscape } from './soundscape.ts';
import { RARE_LIGHT, rarityOf } from './rules/origins.ts';
import { desktop } from '../../scripts/desktop.ts';
import type { Room as Joined } from '../net/room.ts';
import { Company } from './net/company.ts';
import type { Op } from './net/ledger.ts';
import type { Store } from './store.ts';
import { toPack } from './save.ts';
import { Events } from './events.ts';
import { Herd } from './herd.ts';
import { Mech } from './mech.ts';
import { Vaults } from './vaults.ts';
import { Echoes } from './echoes.ts';
import { Guide } from './guide.ts';
import { Raising } from './raising.ts';
import { answers, pulls } from './data/ribbons.ts';
import { Town } from './town.ts';
import { Wild } from './wild.ts';
import type { Placed, Slot, World } from './world.ts';
import type { HearthArt } from './render/art.ts';
import { HeroArt } from './render/hero.ts';
import { View } from './render/view.ts';
import { HearthHud } from './ui/hud.ts';
import { Panels } from './ui/panels.ts';

type MusicId = NonNullable<Parameters<typeof wantMusic>[0]>;
export interface HearthOptions { readonly store: Store; readonly w: World; readonly s: Realm; readonly art: HearthArt; readonly heroSheet: HTMLImageElement; readonly look: HeroLook; readonly fresh: boolean; readonly onExit: (why?: string) => void; readonly onQuit?: () => void; /** Opens a room for friends, where that can be done. */ readonly invite?: () => Promise<Joined> }
export interface Drop { id: string; n: number; x: number; y: number; vx: number; vy: number; t: number; px: number; py: number; /** Came loose close to the hand: it comes the whole way by itself, through rock if need be. */ mine?: boolean; /** Thrown on purpose among friends (T-180): its name between games, whose it is if not ours, and when it was last asked for. */ gid?: number; from?: number; asked?: number }
/** So near, in px, a thing has to come loose to be the hand's own doing. */
const COMES = 150;
/** Something on its way from a hand into the fire. */
export interface Flight { readonly id: string; t: number; readonly x: number; readonly y: number; readonly tx: number; readonly ty: number }
/** What a cell holds that one may do something with, in a word or two. */
const VERBS: Readonly<Record<string, string>> = { waylight: 'Walk to another light', gate: 'Step through', 'well-winch': 'Go down the Well', counter: 'The stall', 'keepsake-table': 'Look at your keepsakes', 'lore-stone': 'Read', 'well-bell': 'Ring the bell', 'keeper-seal': 'Lay your hand on the seal', 'road-door': 'Leave the Hearthwild', 'satchel-lost': 'Take back what was yours', telescope: 'Look up', 'tall-clock': 'Read the clock', bathtub: 'Take a bath', assembler: 'Choose what it makes', compost: 'Look inside', beehive: 'Look inside', 'bell-bow': 'Load it' };

export class HearthGame {
  readonly w: World;
  readonly s: Realm;
  readonly art: HearthArt;
  readonly me: Wanderer;
  readonly hands: Hands;
  readonly wild: Wild;
  readonly town: Town;
  readonly events: Events;
  readonly mech: Mech;
  readonly herd: Herd;
  readonly vaults: Vaults;
  readonly echoes: Echoes;
  readonly guide: Guide;
  readonly raising: Raising;
  readonly mem: Memory;
  readonly water: Water;
  readonly ui: GameUI;
  readonly hud: HearthHud;
  readonly panels: Panels;
  readonly r: Renderer;
  readonly view: View;
  readonly hero: HeroArt;
  readonly fx = new Particles(520);
  readonly feel = new Feel(() => !shakeAllowed() || reducedMotion());
  readonly input: Input;
  readonly loop: Loop;
  readonly opts: HearthOptions;
  readonly cam = { x: 0, y: 0, px: 0, py: 0 };
  readonly drops: Drop[] = [];
  readonly flights: Flight[] = [];
  /** The fire shakes its head: it wants something else. */
  nudge = 0;
  private kindling = 0;
  readonly numbers: { x: number; y: number; n: string; t: number; color: string }[] = [];
  q: Stats;
  power: Record<string, number> = {};
  rooms: Room[] = [];
  nets: Net[] = [];
  guards: Placed[] = [];
  homeThings: Placed[] = [];
  counterId = 0;
  shaken: { id: number; t: number } | null = null;
  t = 0;
  private woke = -9;
  /** Inside the light, and how deep. */
  home = false;
  deep = -99;
  veil = 0;
  lost = false;
  sleeping = 0;
  private napping = false;
  /** What E would do now. */
  focus: { t: Placed; verb: string } | null = null;
  private lostT = 0;
  private dirty = 0.01;
  private goodsDirty = false;
  private slow = 0;
  private ears: Soundscape | null = null;
  private earsT = 0;
  private pickT = 0;
  private faults = 0;
  private cold = 0;
  private lamped = false;
  private netT = 0;
  private cropT = 0;
  private waterT = 0;
  private saveT = 60;
  private saving: Promise<void> | null = null;
  private saveBad = false;
  private seenT = 0;
  private placeId = '';
  private track = '';
  private readonly ac = new AbortController();
  private wasNight = false;
  /** The friends in this world, or null when one plays alone (T-180). */
  company: Company | null = null;
  /** Lying down, until everybody has. */
  abed = false;
  /** Neighbours one has seen move in. */
  private housed = new Set<string>();
  private friendT = 0;

  constructor(stage: HTMLElement, o: HearthOptions) {
    this.opts = o;
    this.w = o.w;
    this.s = o.s;
    this.art = o.art;
    const { signal } = this.ac;
    this.mem = new Memory(o.s.seed);
    this.water = new Water(o.w, (c, r) => { this.cell(c, r); this.company?.ground.water(c, r); });
    this.input = new Input(signal);
    this.ui = new GameUI(stage, this.input, signal, { menu: () => this.panels.pause(), map: () => this.panels.map(), help: () => this.panels.help() });
    this.ui.root.classList.add('hw-root');
    this.ui.setMinimap(false);
    this.r = new Renderer(this.ui.viewport, o.art.items as HTMLImageElement, {});
    this.hero = new HeroArt(o.heroSheet, o.look);
    this.q = statsOf(o.s, {});
    this.me = new Wanderer(o.w, {
      sfx: (n) => this.sfx(n), dust: (x, y, n) => this.dust(x, y, n), splash: (x, y) => this.splash(x, y),
      hurt: (n, why) => { if (this.me.safe <= 0 || why === 'drown') this.hurt(n * MODES[this.s.mode].hurt, why); },
    });
    this.hands = new Hands(this);
    this.wild = new Wild(this);
    this.town = new Town(this);
    this.events = new Events(this);
    this.mech = new Mech(this);
    this.herd = new Herd(this);
    this.vaults = new Vaults(this);
    this.echoes = new Echoes(this);
    this.guide = new Guide(this);
    this.raising = new Raising(this);
    this.view = new View(this);
    this.panels = new Panels(this);
    this.hud = new HearthHud(this, signal);
    this.loop = new Loop((dt) => this.safely(() => this.update(dt)), (a) => this.safely(() => this.view.draw(a)));
    this.w.onCell = (c, r) => { this.cell(c, r); if (this.leads) this.water.stir(c, r); this.company?.ground.cell(c, r); };
    this.w.onThing = (t, gone) => { if (objOf(t.k).cat !== 'wild') this.changed(); this.company?.ground.thing(t, gone); };
    const { me } = this.s;
    if (me.x || me.y) this.me.place(me.x, me.y); else this.me.place(this.w.spawn.c * 16 + 3, this.w.spawn.r * 16 - 22);
    this.read(true);
    this.wire(signal);
    this.count();
  }

  // ── Coming and going ───────────────────────────────────────────────────────
  start(): void {
    this.size();
    this.frame(1, true);
    this.panels.warm();
    this.loop.start();
    const { s } = this;
    if (!this.leads) this.ui.showTitle(s.name, `Day ${s.day}, in the world of ${this.company!.room.players.get(0)?.name ?? 'a friend'}`);
    else if (this.opts.fresh) this.ui.showTitle(s.name, 'Nobody has remembered this place in a long time');
    else this.ui.showTitle(s.name, `Day ${s.day}`);
    wantAmbient(false);
    this.music();
    this.goals();
  }
  destroy(): void {
    this.loop.stop();
    if (this.company) { this.company.close(); desktop?.setShared?.(false); }
    this.deafen();
    this.ac.abort();
    this.w.onCell = this.w.onThing = null;
    wantMusic(null);
    this.ui.root.remove();
    this.hud.destroy();
  }
  /** Out to the list of worlds, with everything written first. */
  async leave(quit = false): Promise<void> {
    const { company } = this;
    this.loop.stop();
    this.tuck();
    // Everybody's bag is written down before the light goes out.
    if (company) await company.farewell();
    const ok = await this.save(true);
    if (!ok) { this.loop.start(); this.ui.showNotice('Your world could not be saved, so it stays open. Export a copy from the pause menu before you leave.'); return; }
    this.destroy();
    if (quit) this.opts.onQuit?.(); else this.opts.onExit();
  }
  /** Loose things come along, or wait in a pack where they lay. */
  tuck(): void {
    const rest: Slot[] = [];
    for (const d of this.drops) { if (d.from !== undefined) continue; const n = add(this.s.me.bag, d.id, d.n); if (n) rest.push({ id: d.id, n }); }
    this.drops.length = 0;
    if (rest.length) this.pack(rest);
  }
  private pack(list: Slot[]): boolean {
    const c0 = Math.floor(this.me.cx / 16);
    const r0 = Math.floor((this.me.foot - 1) / 16);
    for (let d = 0; d < 24; d++) for (const c of d ? [c0 - d, c0 + d] : [c0]) for (const r of [r0, r0 - 1, r0 - 2, r0 + 1, r0 + 2]) if (this.w.inside(c, r) && !this.w.solid(c, r) && this.w.clear(c, r, 1, 1, objOf('satchel-lost').layer)) { this.w.put('satchel-lost', c, r, { bag: Array.from({ length: 45 }, (_, i) => list[i] ?? null), d: { day: this.s.day } }); return true; }
    return false;
  }
  async save(last = false): Promise<boolean> {
    // A friend's world is written down by them, and what one carries in it with it.
    if (!this.leads) { this.company!.keep(); return true; }
    if (this.saving) { await this.saving; if (!last) return true; }
    const { s, me } = this;
    this.raising.finish();
    s.me.x = Math.round(me.body.x);
    s.me.y = Math.round(me.body.y);
    s.weather = s.weather || 'clear';
    let ok = true;
    const isDawn = s.time < 5;
    this.saving = (async () => {
      try { await this.opts.store.write(toPack(this.w, s, Date.now()), isDawn); if (this.saveBad) { this.saveBad = false; this.ui.hideNotice(); } } catch (err) { ok = false; this.saveBad = true; console.error('The world could not be saved', err); this.ui.showNotice('Your world could not be saved. It is safe while this window is open: export a copy from the pause menu.'); }
    })();
    await this.saving;
    this.saving = null;
    this.saveT = 60;
    this.hud.saved(ok);
    return ok;
  }

  // ── Friends (T-180) ─────────────────────────────────────────────────────────
  /** Whether time, water, fields and neighbours are for this game to move: alone, or as the host. */
  get leads(): boolean { return !this.company || this.company.host; }
  /** Whether anybody stands so near to a place. */
  anyone(x: number, y: number, reach: number): boolean { return Math.hypot(this.me.cx - x, this.me.cy - y) < reach || !!this.company?.nearest(x, y, reach); }
  /** Opens this world to friends, or steps into one of theirs. */
  share(room: Joined): Company {
    this.alone();
    this.housed = new Set(Object.keys(this.s.folk).filter((k) => this.s.folk[k]!.home));
    const company = new Company(this, room);
    this.company = company;
    for (const q of this.mech.cars) q.mine = company.host;
    company.begin();
    desktop?.setShared?.(true);
    return company;
  }
  /** The invitation under way, and what there is to say of it. */
  inviting = false;
  inviteSays = '';
  async invite(): Promise<void> {
    if (this.company || this.inviting || !this.opts.invite) return;
    this.inviting = true;
    this.inviteSays = 'Opening your world…';
    this.panels.company(true);
    try {
      const room = await this.opts.invite();
      if (this.ac.signal.aborted) { room.close(); return; }
      this.share(room);
      this.inviteSays = '';
      this.note('waylight', `This world is open. Give your friends the code ${room.code}.`);
      this.sfx('open');
    } catch (err) {
      this.inviteSays = err instanceof Error ? err.message : 'That did not work. Try again.';
      if (!this.ui.panelOpen) this.note('waylight', this.inviteSays);
    }
    this.inviting = false;
    this.panels.company(true);
  }
  /** To a friend, wherever they are. */
  goTo(slot: number): void {
    const f = this.company?.friends.get(slot);
    if (!f?.here || this.lost || this.sleeping) return;
    this.jump(Math.floor(f.cx / 16), Math.floor((f.foot - 2) / 16));
  }
  /** Closes it again: whoever was here goes, and the world goes on. */
  alone(): void {
    const { company } = this;
    if (!company) return;
    company.close();
    desktop?.setShared?.(false);
    this.company = null;
    this.abed = false;
    for (const f of this.wild.foes) if (f.far !== null) f.gone = true;
    for (let i = this.drops.length - 1; i >= 0; i--) if (this.drops[i]!.from !== undefined) this.drops.splice(i, 1);
    for (const q of this.mech.cars) q.mine = true;
    this.ui.setHint(null);
  }
  /** The friend whose world this is has gone, and the world with them. */
  parted(): void { this.company?.close(); this.destroy(); this.opts.onExit('Your friend has closed their world. What you carried waits for you in it.'); }
  /** Something about a thing was changed by somebody else. */
  bodyCame(t: Placed, keys: readonly string[]): void {
    const o = objOf(t.k);
    if (keys.some((k) => k === 'open' || k === 'up' || k === 'lock' || k === 'sealed' || k === 'forced')) this.w.bar(t);
    this.view.staleThing(t);
    if (o.cat !== 'wild' && keys.some((k) => k === 'out' || k === 'lit' || k === 'ribbon' || k === 'lock' || k === 'open' || k === 'sealed' || k === 'forced')) this.changed();
    if (keys.includes('ribbon') || (keys.includes('open') && pulls(o))) this.mech.heard();
  }
  /** What friends share has been changed by one of them. */
  came(ops: readonly Op[]): void {
    let again = false;
    for (const [key, v] of ops) {
      const cut = key.indexOf(':');
      const [what, rest] = cut < 0 ? [key, ''] : [key.slice(0, cut), key.slice(cut + 1)];
      switch (what) {
        case '#done': {
          if (v !== true) break;
          const goal = rest.startsWith('goal:') ? GOALS.find((q) => q.id === rest.slice(5)) : null;
          if (goal) this.met(goal);
          if (rest.startsWith('mile:')) for (const m of MILES) if (rest === `mile:${m[0]}`) this.mile(m);
          again = true;
          break;
        }
        case '#known': case '#plans': this.panels.recipesStale = true; break;
        case '#site': case '#room': case '#rung': case '#pin': this.panels.mapStale = true; break;
        case '#bells': if (v === true) { const st = STRATA.find((q) => q.id === rest); if (st) { this.ui.showTitle(`The bell of ${st.name}`, 'The winch above has heard it.', undefined, undefined, 'triumph'); this.sfx('deepBell'); } } break;
        case '#told': if (rest.startsWith('pack:') && v === true) this.note('coin-purse', 'The Long Caravan has found your light.'); break;
        case '+glints': this.hud.coin(); break;
        case '+given': case '+fed': again = true; break;
        case '=level': this.grown(); break;
        case '=folk': if (this.at(rest) && !this.housed.has(rest)) { this.housed.add(rest); this.town.stays(rest); } this.changed(); break;
        case '=ribbon': this.mech.heard(); break;
        case '=whole': if (this.s.whole && !this.mem.whole) this.healed(); break;
        case '=thing': case '=gives': case '=force': case '=least': case '=herd': this.changed(); break;
        case '=weather': this.view.clear(); break;
        default:
      }
    }
    if (again) this.guide.again();
  }
  /** Somebody has built where one stands: out of it, by the shortest way. */
  unstick(): void {
    const { body: b } = this.me;
    const free = (x: number, y: number): boolean => { for (let r = Math.floor((y + 1) / 16); r <= Math.floor((y + b.h - 1) / 16); r++) for (let c = Math.floor((x + 1) / 16); c <= Math.floor((x + b.w - 1) / 16); c++) if (this.w.solid(c, r)) return false; return true; };
    if (free(b.x, b.y)) return;
    for (let d = 2; d < 160; d += 2) for (const [x, y] of [[0, -d], [-d, 0], [d, 0], [0, d]] as const) if (free(b.x + x, b.y + y)) { b.x += x; b.y += y; this.me.px = b.x; this.me.py = b.y; return; }
  }
  /** Water poured or scooped by hand. */
  poured(c: number, r: number): void { this.water.stir(c, r); this.cell(c, r); this.company?.ground.water(c, r); }
  /** Shows a stretch of the map, to friends as well. */
  private show(c: number, r: number, reach: number): void { this.reveal(c, r, reach); this.company?.tell('seen', [Math.round(c), Math.round(r), reach]); }

  // ── Small helpers everybody uses ───────────────────────────────────────────
  get hour(): number { return hour(this.s); }
  get night(): boolean { return isNight(this.s); }
  get weather(): Weather { return WEATHER[this.s.weather] ?? WEATHER.clear!; }
  /** What the hint says while one lies there and waits for the others. */
  private get waiting(): string { const list = this.company?.friendly ?? []; const n = list.filter((f) => f.abed).length + 1; return `${n} of ${list.length + 1} have lain down. Get up by walking.`; }
  get busy(): boolean { return this.ui.busy || this.sleeping > 0 || this.lost; }
  sfx(n: Sfx): void { sfx(n); }
  get folk(): number { return Object.values(this.s.folk).filter((f) => f.home).length; }
  /** Whether a part of the game has shown itself yet. */
  opened(p: Part): boolean { return open(this.s, p); }
  at(who: string): boolean { return !!this.s.folk[who]?.home; }
  placeOf(c: number, r: number): ReturnType<typeof placeAt> { const k = Math.max(0, Math.min(this.w.cols - 1, c)); return placeAt(this.w.land[k]!, this.w.top[k]!, r); }
  treeHere(c: number): string { const l = landN(this.w.land[Math.max(0, Math.min(this.w.cols - 1, c))]!); return l.trees.length ? l.trees[Math.floor(roll(this.s) * l.trees.length)]!.k : 'tree-oak'; }
  hearthThing(): Placed | null { const t = this.w.things.get(this.s.hearth.thing); return t?.k === 'hearth' ? t : null; }
  hearthAt(): { x: number; y: number } | null { const t = this.hearthThing(); return t ? { x: t.c * 16 + 24, y: t.r * 16 + 24 } : null; }
  lit(t: Placed): boolean { return this.mem.has(t.c, t.r); }
  burst(x: number, y: number, n: number, colors: readonly string[], v = 60, up = 20): void { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; const k = Math.random() ** 0.6 * v; this.fx.emit(x, y, Math.cos(a) * k, Math.sin(a) * k - up, 0.3 + Math.random() * 0.5, colors[i % colors.length]!, Math.random() < 0.25 ? 2 : 1, 3); } }
  dust(x: number, y: number, n: number): void { for (let i = 0; i < n; i++) this.fx.emit(x + (Math.random() - 0.5) * 8, y - 1, (Math.random() - 0.5) * 50, -14 - Math.random() * 20, 0.25 + Math.random() * 0.25, i % 2 ? '#b9a48a' : '#8d7a68', 1, 1); }
  splash(x: number, y: number): void { this.sfx('undertow'); for (let i = 0; i < 16; i++) this.fx.emit(x + (Math.random() - 0.5) * 12, y - 2, (Math.random() - 0.5) * 70, -50 - Math.random() * 70, 0.5, i % 3 ? '#8fd0ea' : '#e8faff', 1, 1); }
  chips(x: number, y: number, kind: string, n: number): void { const k = chipColors(kind); for (let i = 0; i < n; i++) this.fx.emit(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 90, -30 - Math.random() * 70, 0.35 + Math.random() * 0.3, k[i % k.length]!, Math.random() < 0.4 ? 2 : 1, 4); }
  leaves(x: number, y: number, tree: string): void { const k = tree === 'tree-rust' ? ['#d0713a', '#a84a28'] : tree === 'tree-petal' ? ['#f2a8c4', '#ffd6e4'] : tree === 'tree-char' || tree === 'tree-rib' ? ['#5a5058', '#8a8088'] : tree === 'tree-glass' ? ['#9fe8ea', '#d8fbff'] : ['#7fae4a', '#4f7f3a']; for (let i = 0; i < 7; i++) this.fx.emit(x + (Math.random() - 0.5) * 34, y + (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 30, -10, 1 + Math.random(), k[i % 2]!, 2, 2); }
  hitAt(x: number, y: number, n: number, great: boolean): void { this.numbers.push({ x: x + (Math.random() - 0.5) * 8, y: y - 4, n: String(n), t: 0, color: great ? '#ffd45e' : '#fff3dd' }); if (this.numbers.length > 30) this.numbers.shift(); }
  drop(id: string, n: number, x: number, y: number): void { if (n <= 0 || !ITEMS.has(id)) return; const mine = Math.hypot(this.me.cx - x, this.me.cy - y) < COMES; for (const d of this.drops) if (d.id === id && Math.abs(d.x - x) < 20 && Math.abs(d.y - y) < 20) { d.n += n; d.mine ||= mine; return; } this.drops.push({ id, n, x, y, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 50, t: 0, px: x, py: y, mine }); }
  /** Out of the fire, in an arc towards whoever feeds it. */
  toss(id: string, n: number, x: number, y: number): void { const dx = this.me.cx - x; this.burst(x, y, 14, ['#ffe9a8', '#ffb45e'], 50, 40); this.drops.push({ id, n, x, y, vx: Math.sign(dx || 1) * Math.min(90, 24 + Math.abs(dx) * 1.1), vy: -190, t: -0.4, px: x, py: y }); }
  glint(n: number, x: number, y: number): void { this.s.glints += n; tally(this.s, 'glints', n); for (let i = 0; i < Math.min(8, n); i++) this.fx.emit(x, y, (Math.random() - 0.5) * 60, -60 - Math.random() * 40, 0.6, '#ffe28a', 1, 1); this.numbers.push({ x, y: y - 10, n: `+${n}`, t: 0, color: '#ffd45e' }); this.hud.coin(); }
  coins(x: number, y: number, n: number): void { this.sfx('pay'); for (let i = 0; i < Math.min(14, 3 + n / 6); i++) this.fx.emit(x + (Math.random() - 0.5) * 8, y, (Math.random() - 0.5) * 40, -50 - Math.random() * 40, 0.7, i % 2 ? '#ffd45e' : '#fff2b8', 2, 1); this.numbers.push({ x, y, n: `+${n}`, t: 0, color: '#ffd45e' }); this.hud.coin(); }
  note(icon: string, text: string): void { this.hud.note(icon, text); }
  /** Something done, perhaps for the first time. */
  first(id: string): void { if (!this.s.done.includes(id)) { this.s.done.push(id); this.goals(); } }
  /** Which aims have been met, and what comes with them. */
  goals(): void {
    const { s } = this;
    for (const g of GOALS) {
      const key = `goal:${g.id}`;
      if (s.done.includes(key) || !g.done(s)) continue;
      s.done.push(key);
      this.met(g);
    }
    for (const m of MILES) {
      if (s.known.length < m[0] || s.hearth.level < 2 || s.done.includes(`mile:${m[0]}`)) continue;
      s.done.push(`mile:${m[0]}`);
      this.mile(m);
    }
    this.guide.again();
  }
  private met(g: (typeof GOALS)[number]): void {
      // What it is given for comes out of the fire, if that is near; then one sees who gives it.
      const h = g.aim && this.home ? this.hearthAt() : null;
      const near = h && Math.hypot(h.x - this.me.cx, h.y - this.me.cy) < 200;
      for (const [id, n] of g.gives) { if (!this.leads && itemOf(id).tool && count(this.s.me.bag, id)) continue; if (near) this.toss(id, n, h.x, h.y - 14); else this.drop(id, n, this.me.cx, this.me.cy - 14); }
      this.hud.met(g);
      this.sfx('achievement');
      this.guide.again();
  }
  private mile([at, id, n]: (typeof MILES)[number]): void { this.drop(id, n, this.me.cx, this.me.cy - 14); this.note(id, `${at} kinds of thing have been in your hands. Somebody has been keeping count, and leaves you this.`); this.sfx('achievement'); }
  bags(): Slot[][] { return [this.s.me.bag, ...this.stores().map((t) => t.bag!)]; }
  stores(): Placed[] { const c = Math.floor(this.me.cx / 16); const r = Math.floor(this.me.cy / 16); return storesNear(this.w, c, r, this.power.stores && this.home ? (t) => this.lit(t) : null); }
  /** Food kept on ice lasts a quarter longer. */
  kept(it: Item): boolean { return this.homeThings.some((t) => t.k === 'icebox' && count(t.bag ?? [], it.id) > 0) || (it.kind === 'food' && this.homeThings.some((t) => t.k === 'icebox') && this.home); }
  heal(n: number, quiet = false): void { const { me } = this.s; const was = me.hp; me.hp = Math.min(this.q.full, me.hp + n); if (!quiet && me.hp > was) { this.sfx('heal'); this.burst(this.me.cx, this.me.cy, 12, ['#ff8a9a', '#ffd0c8'], 30, 30); } }
  warm(share: number): void { this.s.me.ember = Math.min(this.q.most, this.s.me.ember + this.q.most * share); this.burst(this.me.cx, this.me.cy, 12, ['#ffb45e', '#ffe9a8'], 40, 30); }
  hurt(n: number, why: string): void {
    // Among friends the world does not stop for a window; but nothing touches whoever looks into one.
    if (this.lost || this.sleeping || (this.company && this.ui.panelOpen)) return;
    this.abed = false;
    const { me } = this.s;
    me.hp -= n;
    this.me.sitting = false;
    this.hud.flinch();
    this.sfx('hurt');
    this.feel.shake(Math.min(0.6, 0.2 + n * 0.12));
    if (why === 'blow') this.feel.stop(0.05);
    this.burst(this.me.cx, this.me.cy, 10, ['#d83a3a', '#7a1a24', '#ffb0a0'], 90, 40);
    if (me.hp <= 0) this.fall(why);
  }
  /** Lost: what was gathered stays where it fell, and the Hearth remembers the rest. */
  private fall(why: string): void {
    const { s } = this;
    s.me.hp = 0;
    this.lost = true;
    this.abed = false;
    this.lostT = 0;
    this.me.swing = null;
    this.me.climb = null;
    this.me.dash = null;
    this.hands.cast = null;
    this.hands.build = null;
    tally(s, 'lost');
    this.sfx('die');
    this.ui.closePanel();
    this.ui.endDialogue();
    const kept = MODES[s.mode].drop;
    let left = 0;
    if (kept) { const list: Slot[] = []; const { bag } = s.me; for (let i = 0; i < bag.length; i++) { const b = bag[i]; if (b && ['raw', 'part', 'curio'].includes(itemOf(b.id).kind)) { list.push(b); left += b.n; bag[i] = null; } } if (list.length && !this.pack(list)) for (const b of list) add(bag, b!.id, b!.n); }
    const says: Record<string, string> = { blow: 'Something took you for one of its own.', fall: 'It was further down than it looked.', drown: 'The water has a long memory.', cold: 'The ember went out.' };
    this.ui.showTitle('Forgotten', left ? `${says[why] ?? ''} What you gathered waits where you fell.` : (says[why] ?? ''), undefined, undefined, 'fall');
  }
  private wakeUp(): void {
    this.lost = false;
    // In the middle of a Tide the fire gives all it has, and holds off what stands around it for a breath.
    const tide = !!this.wild.tide;
    this.s.me.hp = tide ? this.q.full : Math.max(1, Math.round(this.q.full * PLAYER.wake * 2) / 2);
    this.s.me.ember = this.q.most;
    this.s.me.food = null;
    this.me.air = PLAYER.breath;
    this.goHome(true);
    if (tide) this.wild.flare(this.me.cx);
    this.me.safe = 3;
    this.count();
    this.first('lost');
    void this.save();
  }
  /**
   * While somebody is new here the fire fetches them back whenever they ask, out of any hole. From its fourth size on it
   * gives phials for that, and there are waylights.
   */
  /** Whether the fire fetches one: not out of a fight, unless one is freezing. */
  get fetches(): boolean { const freezing = this.s.me.ember < this.q.most * EMBER.low; return this.s.path === 1 && this.s.hearth.level < 4 && !!this.hearthThing() && (!this.home || this.under > 2) && !this.lost && !this.wild.tide && (freezing || !this.wild.foes.some((f) => !f.beast && f.st !== 'die' && Math.abs(f.x - this.me.cx) < 200 && Math.abs(f.foot - this.me.foot) < 120)); }
  /** So many cells below the grass one stands. */
  get under(): number { return Math.floor((this.me.foot - 1) / 16) - (this.w.top[Math.max(0, Math.min(this.w.cols - 1, Math.floor(this.me.cx / 16)))] ?? 0) + 1; }
  goHome(quiet = false): void {
    const h = this.hearthThing();
    const l = this.mem.lit[0];
    const c = h ? h.c + 1 : l ? Math.floor(l.c) : this.w.spawn.c;
    const r = h ? h.r + 2 : l ? Math.floor(l.r) + 1 : this.w.spawn.r - 1;
    this.jump(c, r, quiet);
  }
  /** Stands somewhere else at once, on the nearest floor. */
  jump(c: number, r: number, quiet = false): void {
    this.burst(this.me.cx, this.me.cy, 30, ['#ffe9a8', '#ffb45e', '#ffffff'], 80, 30);
    let row = r;
    for (let k = 0; k < 40; k++) { if (this.w.solid(c, row) || this.w.solid(c, row - 1)) row--; else if (!this.w.solid(c, row + 1) && !this.w.forPlayer.cell(c, row + 1)) row++; else break; }
    this.me.place(c * 16 + 3, (row + 1) * 16 - 22);
    this.hands.cast = null;
    this.frame(1, true);
    this.view.snap();
    if (!quiet) this.sfx('portalEnter');
    this.burst(this.me.cx, this.me.cy, 30, ['#ffe9a8', '#ffb45e', '#ffffff'], 80, 30);
  }
  /** What a chart shows. */
  chart(kind: string): void {
    const { w } = this;
    if (kind === 'undercroft-chart') { for (const l of w.landings) this.show(l.c, l.r, 9); this.note('undercroft-chart', 'Every landing of the Well is on your map.'); } else if (kind === 'buried-kingdom-chart') { let n = 0; for (const z of w.sites) if (z.lock && !z.open) { z.found = true; this.show(z.c + z.w / 2, z.r + z.h / 2, 9); n++; } this.note('buried-kingdom-chart', n ? `${n} locked rooms are on your map.` : 'There is no locked room left.'); } else { const c = Math.floor(this.me.cx / 16); for (let x = -190; x <= 190; x += 8) this.show(c + x, w.top[Math.max(0, Math.min(w.cols - 1, c + x))]!, 13); this.note('barrow-moor-chart', 'The land to either side is on your map.'); }
  }
  readKeepsake(id: string): void { const k = itemOf(id).keepsake!; const knows = !!this.power.lore || !!this.power['nature:silver'] || this.s.told.includes(`read:${id}`); this.sfx('talk'); this.ui.say(itemOf(id).name, [k.tells, knows ? `It was ${personOf(k.of).name}’s. Lay it on a shelf of the stall, or carry it there, and wait.` : 'Whose it was, it does not say. A keepsake table would show it, or a room full of books.'], () => undefined); }

  // ── The place itself ───────────────────────────────────────────────────────
  private cell(c: number, r: number): void { this.view.stale(c, r); this.dirty = Math.max(this.dirty, 0.35); }
  changed(): void { this.dirty = this.dirty || 0.12; }
  /** Something was set down or taken away a moment ago, and the house has not been looked over yet. */
  get settling(): boolean { return this.dirty > 0; }
  changedGoods(): void { this.goodsDirty = true; }
  /** Something has just been set down. */
  placed(t: Placed): void {
    const { s } = this;
    this.guide.did('put');
    if (t.k === 'hearth') { s.hearth.thing = t.id; this.read(); this.first('hearth'); this.feel.shake(0.4); const h = this.hearthAt()!; this.burst(h.x, h.y, 60, ['#ffe9a8', '#ffb45e', '#ff8a34'], 130, 60); this.sfx('flare'); this.ui.showTitle('The land remembers', 'as far as this light goes', undefined, undefined, 'triumph'); void this.save(); }
    if (t.k === 'waylight') { this.first('waylight'); this.read(); this.sfx('flare'); }
    if (t.k === 'till' || t.k === 'counter') this.first(t.k);
    // Whoever puts up a counter means to sell.
    if (t.k === 'counter' && s.path) s.stall.open = true;
  }
  /** Reads the homestead again: its light, rooms, lines and what stands in it. */
  read(all = false): void {
    const { s, w } = this;
    this.dirty = 0;
    let h = this.hearthThing();
    if (!h) { h = [...w.things.values()].find((t) => t.k === 'hearth') ?? null; s.hearth.thing = h?.id ?? 0; }
    // It looks like what has been given to it.
    if (h) h.d = { ...h.d, stage: hearthStage(s.hearth.level) };
    const wick = folkOf(s, 'wick');
    this.mem.read(w, s, (this.power['nature:ember'] ? 6 : 0), wick.home && wick.back >= 3 ? 5 : 0);
    if (all) this.mem.settle();
    this.homeThings = [];
    this.guards = [];
    this.counterId = 0;
    for (const t of w.things.values()) { const o = objOf(t.k); if (o.cat === 'wild') continue; if (this.lit(t)) this.homeThings.push(t); if (o.cat === 'watch') this.guards.push(t); if (t.k === 'counter' && (!this.counterId || this.lit(t))) this.counterId = t.id; }
    this.rooms = readRooms(w, (c, r) => this.mem.has(c, r));
    const was = this.power;
    this.power = powers(this.rooms);
    if ((!!was['nature:ember']) !== (!!this.power['nature:ember'])) this.mem.read(w, s, this.power['nature:ember'] ? 6 : 0, wick.home && wick.back >= 3 ? 5 : 0);
    this.nets = readNets(w);
    this.mech.read();
    this.vaults.read();
    this.herd.read();
    for (const q of this.rooms) {
      if (!q.kind) continue;
      this.first('room');
      if (q.grade >= 2) this.first('fine');
      const key = `room:${q.kind}`;
      if (!s.done.includes(key)) { s.done.push(key); if (!all) { this.sfx('learn'); this.note(q.kind === 'bedroom' ? 'timber-bed' : 'founders-plans', `A ${roomKind(q.kind).name.toLowerCase()}, and it is yours.`); } }
    }
    this.count();
  }
  /** Adds up what the wanderer can do. */
  count(): void {
    this.q = statsOf(this.s, this.power);
    const mat = (id: string | null) => (id ? itemOf(id).mat ?? null : null);
    const { worn } = this.s.me;
    this.hero.dress({ helm: mat(worn.helm), cuirass: mat(worn.cuirass), greaves: mat(worn.greaves) });
    this.s.me.hp = Math.min(this.s.me.hp, this.q.full);
  }
  reveal(c: number, r: number, reach: number): void {
    const { w } = this;
    let any = false;
    for (let y = Math.max(0, Math.floor(r - reach)); y <= Math.min(w.rows - 1, r + reach); y++) for (let x = Math.max(0, Math.floor(c - reach)); x <= Math.min(w.cols - 1, c + reach); x++) { const i = y * w.cols + x; if (!w.seen[i] && Math.hypot(x - c, y - r) <= reach) { w.seen[i] = 1; any = true; } }
    if (any) this.panels.mapStale = true;
  }

  // ── Every step ─────────────────────────────────────────────────────────────
  /** The loop asks for its next frame only once this one is over, so one mistake would stop the world for good. It costs that frame instead. */
  private safely(what: () => void): void {
    try { what(); } catch (err) {
      if (this.faults++ < 20) console.error('The Hearthwild stumbled, and goes on', err);
      this.input.endFrame();
    }
  }
  private update(dt0: number): void {
    const { input: k, ui, s } = this;
    ui.tick(dt0, reducedMotion());
    this.hud.tick(dt0);
    // Alone, the world waits while a window is open. Friends do not wait for one another.
    const { company } = this;
    company?.step(dt0);
    if (this.company !== company) return;
    if (ui.panelOpen) { if (!company) { k.endFrame(); return; } this.panels.fresh(dt0); }
    if (this.feel.hitstop > 0) { this.feel.hitstop -= dt0; k.endFrame(); return; }
    const dt = dt0 * this.feel.timeScale;
    this.feel.update(dt0);
    this.t += dt;
    s.played += dt0;
    if (this.sleeping > 0) { this.dream(dt); k.endFrame(); return; }
    if (this.lost) { this.lostT += dt; this.me.anim = { name: 'death', frame: Math.min(4, Math.floor(this.lostT * 6)), t: 0 }; if (this.lostT > 3.1) this.wakeUp(); }
    const still = ui.busy || this.lost;
    const p = this.me;
    if (ui.busy && !ui.panelOpen && k.wasPressed('back')) { ui.endDialogue(); k.endFrame(); return; }
    if (ui.busy && !ui.panelOpen && (k.wasPressed('interact') || k.wasPressed('attack') || k.wasPressed('jump'))) ui.advance();
    const held = (a: Action) => !still && k.isDown(a);
    const up = held('up');
    const down = held('down');
    if (!this.lost) p.step(dt, { left: held('left'), right: held('right'), up, down, jump: held('jump') || (up && p.climb === null && !this.onLadder()), jumped: !still && (k.wasPressed('jump') || (k.wasPressed('up') && !this.onLadder() && !this.look(false))), dashed: !still && k.wasPressed('dash') }, { speed: 1 + this.q.speed, leap: 1 + this.q.leap, fall: 1 + this.q.fall, breath: 1 + this.q.breath, dash: 1 }, still);
    if (this.abed && !p.sitting) this.abed = false;
    this.look(true);
    if (!still) this.keys();
    this.hands.step(dt, up, down);
    if (!this.lost) this.hands.sweep();
    this.live(dt);
    this.wild.step(dt);
    this.town.step(dt);
    this.events.step(dt);
    this.mech.step(dt);
    this.herd.step(dt);
    this.vaults.step(dt);
    this.echoes.step(dt);
    this.raising.step(dt);
    this.guide.step(dt, held('left') || held('right'));
    this.burnt(dt);
    this.loose(dt);
    this.fx.update(dt, this.t);
    for (const n of this.numbers) n.t += dt;
    while (this.numbers[0] && this.numbers[0].t > 0.9) this.numbers.shift();
    if (this.shaken && (this.shaken.t -= dt) <= 0) this.shaken = null;
    this.frame(dt, false);
    k.endFrame();
  }
  private onLadder(): boolean { const c = Math.floor(this.me.cx / 16); return this.w.ladder(c, Math.floor((this.me.foot - 3) / 16)) || this.w.ladder(c, Math.floor((this.me.body.y + 6) / 16)); }
  private keys(): void {
    const { input: k, hands } = this;
    if (k.wasPressed('back')) { if (hands.build) this.setBuild(null); else this.panels.pause(); return; }
    if (k.wasPressed('bag')) { this.page('bag'); return; }
    if (k.wasPressed('map')) { this.page('map'); return; }
    if (k.wasPressed('help')) { this.panels.help(); return; }
    if (k.wasPressed('tree')) { if (hands.build) this.setBuild(null); else this.page('build'); return; }
    if (k.wasPressed('slotNext')) this.step1(1);
    if (k.wasPressed('slotPrev')) this.step1(-1);
    if (k.wasPressed('skill')) { hands.flip = !hands.flip; this.sfx('turn'); }
    if (k.wasPressed('skill2')) { if (hands.build) { hands.build.field = !hands.build.field; hands.build.drag = null; this.sfx('notch'); this.hud.bar(); } else this.quick(); }
    if (k.wasPressed('interact')) this.act();
    if (k.wasPressed('attack')) hands.strike();
  }
  /** Opens a window somebody asked for. Whoever finds one early keeps it. */
  page(p: 'bag' | 'make' | 'build' | 'map' | 'book'): void { unlock(this.s, p); if (p === 'make') this.panels.craft(null); else this.panels[p](); }
  /** The best mending thing in the bag, at a touch. */
  private quick(): void {
    const { bag } = this.s.me;
    const list = bag.map((b, i) => ({ b, i })).filter((q) => q.b && itemOf(q.b.id).heals && itemOf(q.b.id).lasts !== 0 || (q.b && itemOf(q.b.id).kind === 'draught' && itemOf(q.b.id).heals));
    list.sort((a, b) => Number(itemOf(b.b!.id).kind === 'draught') - Number(itemOf(a.b!.id).kind === 'draught') || itemOf(a.b!.id).heals! - itemOf(b.b!.id).heals!);
    const pick = list[0];
    if (!pick) { this.hands.say('Nothing in the bag would mend you.'); return; }
    this.hands.spend(itemOf(pick.b!.id), { bag, i: pick.i });
  }
  select(i: number): void { if (i < 0 || i >= PLAYER.hot) return; this.s.me.hot = i; this.hands.cool = Math.max(this.hands.cool, 0.05); this.hud.held(); }
  private step1(d: number): void { if (this.hands.build) { this.hud.cycleBuild(d); return; } this.select((this.s.me.hot + d + PLAYER.hot) % PLAYER.hot); this.sfx('notch'); }
  setBuild(b: Hands['build']): void { this.hands.build = b; this.sfx(b ? 'open' : 'close'); this.hud.bar(); }

  /** Time, ember, weather and everything that works by itself. */
  private live(dt: number): void {
    const { s, me: p, q } = this;
    const c = Math.floor(p.cx / 16);
    const r = Math.floor((p.foot - 4) / 16);
    // The first evening waits until there is a fire worth sitting at.
    if (s.path && s.hearth.level < 2) s.time = Math.min(DAY.long * 0.3, s.time + dt * 0.5);
    else if (this.mem.lit.length) s.time += dt; else s.time = Math.min(DAY.long * 0.45, s.time + dt * 0.35);
    if (s.time >= DAY.long) { if (this.leads) this.morning(); else s.time = DAY.long - 0.01; }
    this.mem.grow(dt);
    this.deep = this.mem.depth(c, r);
    const was = this.home;
    this.home = this.deep >= 0;
    if (was !== this.home && this.mem.lit.length) { this.sfx(this.home ? 'kindle' : 'gust'); if (!this.home) this.first('out'); }
    this.veil = Math.max(0, this.veil - dt);
    // The ember.
    if (this.home) { s.me.ember = Math.min(q.most, s.me.ember + EMBER.refill * dt); this.cold = 0; s.me.hp = Math.min(q.full, s.me.hp + ((PLAYER.mend + q.mend) / 60) * dt); }
    else if (this.mem.lit.length && !this.lost && !(this.company && this.ui.panelOpen)) {
      const place = this.placeOf(c, r);
      const base = !place.deep && this.night ? EMBER.night : EMBER.drain;
      const by = (base + EMBER.danger * Math.max(0, place.danger - 1)) * MODES[s.mode].drain * Math.max(0.12, 1 + q.drain) * (place.deep ? 1 : this.weather.drain) * (this.lamped ? EMBER.lamp : 1);
      const before = s.me.ember / q.most;
      s.me.ember = Math.max(0, s.me.ember - by * dt);
      if (before >= EMBER.low && s.me.ember / q.most < EMBER.low) { this.sfx('toll'); this.note('kindled-ember', 'Your ember is low. Go back, or feed it.'); }
      if (s.me.ember <= 0) { this.cold += dt; if (this.cold > EMBER.every) { this.cold = 0; this.hurt(EMBER.cold, 'cold'); } }
      if (q.mend) s.me.hp = Math.min(q.full, s.me.hp + (q.mend / 60) * dt * 0.5);
    }
    // What was eaten and drunk wears off.
    let gone = false;
    for (const l of [s.me.food, s.me.drink, ...s.me.draughts]) if (l) { l.left -= dt; if (l.left <= 0) gone = true; }
    if (gone) { if (s.me.food && s.me.food.left <= 0) s.me.food = null; if (s.me.drink && s.me.drink.left <= 0) s.me.drink = null; s.me.draughts = s.me.draughts.filter((l) => l.left > 0); this.count(); }
    if (this.dirty && (this.dirty -= dt) <= 0) this.read();
    if (this.goodsDirty) { this.goodsDirty = false; }
    if ((this.waterT += dt) > 0.07) { this.waterT = 0; if (this.leads && this.water.busy) this.water.step(700); }
    if ((this.netT += dt) > 0.5) { if (this.leads) this.work(this.netT); else if (this.nets.length) { const air = this.air(); for (const n of this.nets) gauge(n, air); } this.netT = 0; }
    if ((this.cropT += dt) > 2) { if (this.leads) this.grow(this.cropT); this.cropT = 0; }
    // What friends see is on the map as well.
    if (this.company && (this.friendT -= dt) <= 0) { this.friendT = 0.5; for (const f of this.company.friendly) this.reveal(Math.floor(f.cx / 16), Math.floor(f.foot / 16), 13); }
    if ((this.slow += dt) > 0.4) { this.slow = 0; this.around(c, r); }
    if ((this.earsT += dt) > 0.23) { this.listen(this.earsT, c, r); this.earsT = 0; }
    if ((this.saveT -= dt) <= 0 && !this.wild.keeper) void this.save();
    if ((this.seenT -= dt) <= 0) { this.seenT = 0.3; this.reveal(c, r, (this.at('maren') ? 20 : 13) + (this.placeOf(c, r).deep ? 0 : 5)); }
    const night = this.night;
    if (night !== this.wasNight) { this.wasNight = night; if (night) { if (isTide(s)) this.note('soul-shard', 'Something is coming, along the ground.'); if (this.leads && this.at('wick')) for (const t of this.w.things.values()) if (t.k === 'waylight' && t.d?.out) { delete t.d.out; this.changed(); } } this.music(); }
  }
  private deafen(): void { this.ears?.stop(); this.ears = null; }
  /** What there is to be heard from where one stands (soundscape.ts). Nothing at all is made while the sound is off. */
  private listen(dt: number, c: number, r: number): void {
    const at = ambienceGraph();
    if (!at) { this.deafen(); return; }
    if (at.ctx.state !== 'running') return;
    this.ears ??= new Soundscape(at.ctx, at.output);
    const { w, weather } = this;
    const place = this.placeOf(c, r);
    let water = 0;
    for (let y = -5; y <= 7; y += 2) for (let x = -13; x <= 13; x += 2) if (w.wet(c + x, r + y) > 3) water = Math.max(water, 1 - Math.hypot(x, y * 1.4) / 15);
    let fire = 0;
    let chimes = 0;
    let bees = 0;
    for (const t of w.things.values()) {
      const dx = Math.abs(t.c - c);
      const dy = Math.abs(t.r - r);
      if (dx > 13 || dy > 10) continue;
      const near = 1 - Math.hypot(dx, dy) / 17;
      if (t.k === 'windchime') chimes = Math.max(chimes, near);
      else if (t.k === 'beehive') bees = Math.max(bees, near * near);
      else if (near > fire && objOf(t.k).tags.includes('fire') && !t.d?.out) fire = near;
    }
    const h = this.hour;
    const rain = weather.fall === 'rain' && !place.deep ? (weather.id === 'storm' ? 1 : 0.62) : 0;
    this.ears.step(dt, {
      lit: this.mem.has(c, r), dark: Math.min(1, Math.max(0, (1 - skyLight(h)) / 0.88)), dawn: h < 0.12, wind: weather.wind, rain, storm: weather.id === 'storm', snow: weather.fall === 'snow',
      cold: seasonOf(this.s.day).id === 'white' || place.id === 'frost', roofed: !w.sky(c, r), deep: place.deep ? place.n - 8 : 0, water: Math.max(0, water), fire: fire * fire, chimes, bees, marsh: place.id === 'mire' || (water > 0.3 && seasonOf(this.s.day).id !== 'white'),
    });
  }
  /** Things looked at now and then. */
  private around(c: number, r: number): void {
    const { s, w } = this;
    this.lamped = false;
    for (const t of w.things.values()) { const o = objOf(t.k); if (o.light && o.light[0] >= 7 && !t.d?.out && (o.id !== 'camp-ring' || t.d?.lit) && (!o.machine || t.d?.on) && Math.abs(t.c - c) < 8 && Math.abs(t.r - r) < 6) { this.lamped = true; break; } }
    const place = this.placeOf(c, r);
    if (place.id !== this.placeId) {
      const old = this.placeId;
      this.placeId = place.id;
      this.ui.setArea(place.name);
      if (!s.told.includes(`land:${place.id}`)) { s.told.push(`land:${place.id}`); if (old || !this.opts.fresh) this.ui.showTitle(place.name, place.says, place.deep ? `The Deep Well · ${place.n - 8}` : undefined); this.first(`land:${place.id}`); }
      this.music();
    }
    for (const z of w.sites) if (!z.found && c >= z.c - 3 && c <= z.c + z.w + 3 && r >= z.r - 3 && r <= z.r + z.h + 3) { z.found = true; if (this.leads) this.sited(); else this.company!.tell('found', w.sites.indexOf(z), 0); this.note('folded-map', z.name); this.sfx('chime'); }
    // The stall is spoken of a little further than yesterday.
    const rank = rankNo(s);
    if (rank && !s.told.includes(`rank:${rank}`)) { s.told.push(...Array.from({ length: rank }, (_, i) => `rank:${i + 1}`).filter((q) => !s.told.includes(q))); this.ui.showTitle(RANKS[rank]!.name, RANKS[rank]!.opens, 'The stall', undefined, 'triumph'); this.sfx('achievement'); this.first(`rank:${rank}`); }
    // What has been in the bag is known from then on.
    let learned = 0;
    for (const b of s.me.bag) if (b && !s.known.includes(b.id)) { s.known.push(b.id); learned++; const n = rarityOf(b.id); if (itemOf(b.id).keepsake) this.first('keepsake'); else if (n >= 3 && !s.tally[`made:${b.id}`]) this.note(b.id, `${itemOf(b.id).name}. ${n > 3 ? 'There is only one way to come by it.' : 'One does not see many of those.'}`); }
    learned += acquaint(s, this.stores().map((t) => t.bag!));
    if (learned) this.panels.recipesStale = true;
    this.goals();
    this.view.sky.step(w.land[Math.max(0, Math.min(w.cols - 1, c))]!, 0);
    if (s.hearth.level >= HEARTH.length && !s.whole && this.leads && s.keepers.includes('nameless')) this.end();
    this.hud.refresh();
  }
  /** Counted once, however many of us walk in together. */
  sited(): void { this.s.sites++; tally(this.s, 'sites'); }
  private air(): LineAir {
    const { s, w } = this;
    const bertil = folkOf(s, 'bertil');
    return {
      wind: this.weather.wind, bonus: (this.power.turn ?? 0) + (this.power['nature:copper'] ? 0.2 : 0) + (bertil.home ? 0.25 : 0), less: bertil.home && bertil.back >= 3 ? 1 : 0,
      lit: (t) => this.lit(t), changed: (t) => this.view.staleThing(t),
      wet: (c, r) => { const t = w.thing(c, r, 1); if (t && (t.k === 'crop' || t.k === 'sprout')) t.d = { ...t.d, wet: 1 }; },
      reap: (t) => { const out: [string, number][] = []; const reach = objOf(t.k).reach ?? 10; for (const q of [...w.near(t.c + 1, t.r + 1, reach)]) if (q.k === 'crop' && Number(q.d?.g ?? 0) >= 1) { const seed = String(q.d!.seed); const { c, r } = q; for (const [id, n] of reap(w, s, q, false)) { const k = id.startsWith('seed-') ? n - 1 : n; if (k > 0) out.push([id, k]); } if (!w.things.has(q.id)) w.put('crop', c, r, { d: { seed, g: 0, wet: 0 } }); } return out; },
    };
  }
  /** What a machine would say of the line it stands on. */
  lineSays(t: Placed): string {
    const n = this.nets.find((q) => q.machines.includes(t));
    if (!this.lit(t)) return 'It stands outside the light, and nothing turns there.';
    if (!n?.cells.length) return 'No brass line touches it. Lay one from a wheel or a boiler, past a chest, to here.';
    const stores = `${n.stores.length || 'no'} ${n.stores.length === 1 ? 'chest' : 'chests'}`;
    if (n.made <= 0) return `Its line reaches ${stores}, but nothing turns it. A wind wheel would.`;
    const mine = t.d?.off ? 'You have stopped it.' : objOf(t.k).machine!.turn > 0 ? '' : t.d?.want ? (n.share < 1 ? 'It works, but slowly.' : 'It works.') : 'It waits for something to work on.';
    return `Its line reaches ${stores}, gives ${Math.round(n.made)} turns and is asked for ${n.asked}. ${mine}`.trim();
  }
  private work(dt: number): void { if (!this.nets.length) return; const air = this.air(); for (const n of this.nets) run(this.w, this.s, n, dt, air); for (const t of this.homeThings) { const o = objOf(t.k); if (t.k === 'draw-well') for (let y = -3; y <= 3; y++) for (let x = -8; x <= 9; x++) air.wet(t.c + x, t.r + y); void o; } }
  private grow(dt: number): void {
    const { w, s } = this;
    const glass = this.rooms.filter((q) => q.kind === 'glasshouse');
    const by = this.power.garden ?? 0;
    for (const t of growCrops(w, s, (c, r) => this.mem.has(c, r), dt, (t) => (glass.length && glass.some((q) => t.c >= q.c && t.c < q.c + q.w && t.r >= q.r && t.r < q.r + q.h) ? 1 + by : seasonOf(s.day).grow), this.weather.rain)) {
      if (t.k === 'sprout' && Number(t.d?.g ?? 0) >= 1) { const k = String(t.d?.tree ?? 'tree-oak'); const o = objOf(k); let ok = w.clear(t.c, t.r - o.h + 1, 1, o.h - 1, 1); for (let y = 0; y < o.h; y++) if (w.solid(t.c, t.r - y) || w.back(t.c, t.r - y) >= 32) ok = false; if (ok) w.become(t, k, t.c, t.r - o.h + 1); else t.d!.g = 0.9; }
    }
    // Crows, by day, where nothing stands guard over the field.
    if (!this.night && roll(s) < 0.006) { const crops = [...w.things.values()].filter((t) => t.k === 'crop' && this.lit(t) && Number(t.d?.g ?? 0) > 0.4 && ![...w.near(t.c, t.r, 12)].some((q) => q.k === 'scarecrow')); const t = crops[Math.floor(roll(s) * crops.length)]; if (t && crops.length > 4 && !this.rooms.some((q) => q.cells.includes(t.r * w.cols + t.c))) { t.d!.g = 0.3; this.sfx('caw'); this.note('crow-feather', 'Crows have been at the field. A scarecrow would keep them off.'); } }
  }
  private morning(): void {
    const { s } = this;
    const notes = dawn({ w: this.w, s, m: this.mem, power: this.power, lit: (t) => this.lit(t), reveal: (c, r, n) => this.show(c, r, n) });
    if (this.company) { this.company.sync(true); this.company.tell('dawn', { s: this.sleeping > 0, n: notes.map((q) => ({ icon: q.icon, text: q.text })) }); }
    this.firstLight(notes);
    void this.save();
  }
  /** A new day, for each of us. */
  private firstLight(notes: Parameters<HearthHud['dawn']>[0]): void {
    const { s } = this;
    s.me.rest = 0;
    s.me.extra = this.at('ebba') && folkOf(s, 'ebba').back >= 3 ? 1 : 0;
    this.read();
    this.wild.dawn();
    this.sfx('bell');
    this.hud.dawn(notes);
    this.view.clear();
    this.music();
    this.goals();
    if (s.tide.next === s.day + 1 && this.at('garrick') && folkOf(s, 'garrick').back >= 3) { this.sfx('toll'); this.note('alarm-bell', 'Garrick rings the bell: the Tide comes tomorrow night.'); }
  }
  /** Guest: morning has come in the host's world. */
  woken(slept: boolean, notes: Parameters<HearthHud['dawn']>[0]): void {
    this.firstLight(notes);
    if (slept) this.refreshed();
    this.company?.keep();
  }
  /** The night slept through: everything that would have happened, does. */
  sleep(bed: Placed): void {
    // The same key pressed once more on waking must not sleep through the evening one rested for.
    if (this.t < this.woke + 2.5) return;
    if (this.wild.tide) { this.hands.say('Not while they are at the door.'); return; }
    if (isTide(this.s) && this.hour >= DAY.open && this.hour < 0.9) { this.hands.say('You cannot sleep. Something is coming tonight.'); return; }
    if (this.wild.foes.some((f) => !f.beast && f.awake && Math.hypot(f.x - this.me.cx, f.y - this.me.cy) < 260)) { this.hands.say('Something is too close.'); return; }
    this.me.place((bed.c + 1) * 16, (bed.r + 1) * 16 - 14);
    // The night is slept through when everybody lies down: the host's game sees to that (company.ts).
    if (this.company?.friendly.length || !this.leads) { this.abed = this.me.sitting = true; this.sfx('bellChain'); return; }
    this.doze();
  }
  doze(): void {
    if (this.sleeping > 0) return;
    this.sleeping = 0.001;
    this.napping = this.hour < DAY.open;
    this.hands.cast = null;
    this.ui.setHint(null);
    this.sfx('bellChain');
  }
  /** Slept through. */
  private refreshed(): void {
    const { me } = this.s;
    me.rest = Math.round((this.power.rest ?? 0)) + (this.power['nature:crimson'] ? 1 : 0);
    this.count();
    me.hp = this.q.full;
    me.ember = this.q.most;
    this.sleeping = 0;
    this.abed = false;
    this.view.fade = 1;
  }
  /** Rested by day, until the lamps are lit. */
  rested(): void { this.s.me.hp = this.q.full; this.count(); this.sleeping = 0; this.abed = false; this.woke = this.t; this.view.fade = 1; }
  private dream(dt: number): void {
    this.sleeping += dt;
    this.view.fade = Math.min(1, this.sleeping / 1.1);
    if (this.sleeping < 1.4) return;
    // The host's game says when it is morning; should it never do so, one gets up.
    if (!this.leads) { if (this.sleeping > 8) { this.sleeping = 0; this.abed = false; } return; }
    if (this.napping) {
      // By day one only rests, and wakes when the lamps are lit.
      const till = DAY.open * DAY.long - this.s.time;
      for (let k = 0; k < till; k += 6) this.work(6);
      this.grow(till);
      this.s.time += till;
      this.rested();
      if (this.company) { this.company.sync(true); this.company.tell('rested', 0); }
      return;
    }
    const left = DAY.long - this.s.time;
    this.town.overnight(left);
    for (let k = 0; k < left; k += 6) this.work(6);
    this.grow(left);
    this.s.time = 0;
    this.morning();
    this.refreshed();
    tally(this.s, 'slept');
    this.first('sleep');
  }
  private end(): void {
    const { s } = this;
    s.whole = true;
    this.healed();
    this.first('whole');
    this.panels.nameLand();
    void this.save();
  }
  private healed(): void {
    const { s } = this;
    this.mem.whole = true;
    this.view.clear();
    this.sfx('levelup');
    this.feel.shake(1);
    s.land = s.land || s.name;
    this.ui.showTitle(s.land, 'has a name again, and so does everything in it.', 'The land is whole', undefined, 'triumph');
    this.music();
  }

  // ── Things that lie about ──────────────────────────────────────────────────
  private loose(dt: number): void {
    const { me: p, s } = this;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]!;
      d.px = d.x;
      d.py = d.y;
      d.t += dt;
      const dx = p.cx - d.x;
      const dy = p.cy - d.y;
      const far = Math.hypot(dx, dy);
      const fits = !this.lost && d.t > 0.28 && this.fits(d.id);
      // What a friend has thrown is asked for, and comes when they say so.
      if (d.from !== undefined) { if (fits && far < PLAYER.pull + 16) this.company?.want(d); }
      else if (fits && far < (d.mine ? COMES * 3 : PLAYER.pull + 16) && this.sleeping <= 0) {
        const v = d.mine ? 190 + Math.min(260, d.t * 160) : 190;
        d.vx = (dx / (far || 1)) * v;
        d.vy = (dy / (far || 1)) * v;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (far < 12) {
          const left = add(s.me.bag, d.id, d.n, slotFor(d.id, PLAYER.hot));
          const got = d.n - left;
          if (got) { const fine = rarityOf(d.id) >= 3; if (fine || Math.abs(s.played - this.pickT) > 0.07) { this.sfx(fine ? 'chime' : 'select'); this.pickT = s.played; } if (fine) this.burst(d.x, d.y, 10, [RARE_LIGHT[rarityOf(d.id)]!, '#fff6dc'], 40, 34); this.hud.got(d.id, got); tally(s, `got:${d.id}`, got); }
          d.n = left;
          if (got) this.company?.took(d);
          if (!left) { this.drops.splice(i, 1); if (!s.known.includes(d.id)) this.slow = 1; }
        }
        continue;
      }
      d.vy = Math.min(260, d.vy + 520 * dt);
      const c = Math.floor(d.x / 16);
      if (this.w.solid(Math.floor((d.x + d.vx * dt) / 16), Math.floor((d.y - 2) / 16))) d.vx *= -0.3;
      d.x += d.vx * dt;
      const ny = d.y + d.vy * dt;
      if (this.w.solid(c, Math.floor(ny / 16)) || (d.vy > 0 && this.w.forFoe.cell(Math.max(0, Math.min(this.w.cols - 1, c)), Math.floor(ny / 16)) === 2 && Math.floor(d.y / 16) < Math.floor(ny / 16))) { if (d.vy > 0) d.y = Math.floor(ny / 16) * 16 - 0.5; d.vy = 0; d.vx *= 0.7; } else d.y = ny;
      if (this.w.wet(c, Math.floor(d.y / 16)) > 3) { d.vy *= 0.8; }
      // Of a keepsake there is only the one.
      if (d.t > 420 && far > 700 && !itemOf(d.id).keepsake && d.from === undefined) { d.n = 0; this.company?.took(d); this.drops.splice(i, 1); }
    }
  }
  fits(id: string): boolean { const it = itemOf(id); return this.s.me.bag.some((b) => b === null || (b.id === id && b.n < it.stack)); }

  // ── Doing things with things ───────────────────────────────────────────────
  verb(t: Placed): string | null {
    const o = objOf(t.k);
    if (t.k === 'hearth') return this.fireVerb();
    if (t.d?.lock) return `Unlock with ${itemOf(String(t.d.lock)).name.toLowerCase()}`;
    if (t.k === 'waylight' && t.d?.out) return 'Light it again';
    if (t.k === 'camp-ring') return t.d?.lit ? null : 'Light a fire (3 wood)';
    if (t.d?.sealed || t.d?.glyph !== undefined) return this.vaults.verb(t);
    if (t.k === 'lever') return t.d?.ribbon ? 'Pull the lever' : 'Tie a ribbon to it';
    if (t.k === 'hatch') return t.d?.open ? 'Shut the trapdoor' : 'Open the trapdoor';
    if (t.k === 'ropeway') return this.mech.ropeOf(t).length ? 'Take hold of the rope' : null;
    if ((pulls(o) && (this.s.known.includes(o.id) || this.s.known.includes('ribbon-spool'))) || (this.hands.item?.use === 'ribbon' && answers(o))) return 'Tie a ribbon to it';
    if (VERBS[t.k]) return VERBS[t.k]!;
    if (t.k === 'crop') return Number(t.d?.g ?? 0) >= 1 ? 'Gather it in' : null;
    if (o.tags.includes('cache') && t.k !== 'urn') return t.d?.open ? null : 'Open it';
    if (o.tags.includes('bed')) return this.hour < DAY.open ? 'Rest until evening' : 'Sleep';
    if (o.shows) return 'Lay out goods';
    if (o.station) return `Work at the ${o.name.toLowerCase()}`;
    if (o.slots) return `Open the ${o.name.toLowerCase()}`;
    if (t.d?.out) return 'Light it';
    if (o.machine && o.machine.turn < 0) return t.d?.off ? 'Set it going' : 'Stop it';
    if (o.tags.includes('music')) return 'Play';
    if (o.tags.includes('seat')) return 'Sit down';
    if (o.wild?.tool === 'hand') return 'Pick it';
    if (t.k === 'wayboard') return 'Read the board';
    return null;
  }
  /** Finds what E would act on: under the pointer first, then whatever is nearest. */
  private look(set: boolean): boolean {
    const { me: p, w, hands } = this;
    if (this.busy) { if (set) { this.focus = null; this.ui.setHint(null); } return false; }
    if (this.abed) { if (set) { this.focus = null; this.ui.setHint(this.waiting); } return false; }
    let best: { t: Placed; verb: string } | null = null;
    if (hands.at.by) { const t = w.any(hands.at.c, hands.at.r); if (t && Math.hypot(hands.at.x - p.cx, hands.at.y - p.cy) < (PLAYER.reach + 1) * 16) { const verb = this.verb(t); if (verb) best = { t, verb }; } }
    if (!best) {
      let d = 30;
      const c = Math.floor(p.cx / 16);
      const r = Math.floor(p.cy / 16);
      const seen = new Set<Placed>();
      // What the next step is about comes before whatever stands beside it, and the way out comes last.
      const meant = this.guide.at && this.guide.at.id > 0 ? this.guide.at.id : -1;
      const first = w.things.get(meant);
      if (first && Math.hypot(this.guide.at!.x - p.cx, this.guide.at!.y - p.cy) < (hands.reach + 0.6) * 16) { const verb = this.verb(first); if (verb) { best = { t: first, verb }; d = -99; } }
      for (let y = r - 3; y <= r + 2; y++) for (let x = c - 3; x <= c + 3; x++) for (const layer of [1, 0] as const) {
        const t = w.thing(x, y, layer);
        if (!t || seen.has(t)) continue;
        seen.add(t);
        const o = objOf(t.k);
        const verb = this.verb(t);
        if (!verb) continue;
        const gx = Math.max(0, Math.abs(t.c * 16 + o.w * 8 - p.cx) - o.w * 8);
        const gy = Math.max(0, Math.abs(t.r * 16 + o.h * 8 - p.cy) - o.h * 8);
        const k = Math.hypot(gx, gy) + (o.tags.includes('seat') ? 8 : 0) + (o.wild ? 5 : 0) + (o.tags.includes('exit') ? 14 : 0) + Math.abs(t.c * 16 + o.w * 8 - p.cx) * 0.1;
        if (k < d && gx < 14) { d = k; best = { t, verb }; }
      }
    }
    if (set) {
      const who = this.town.near(p.cx, p.foot);
      const pet = who ? null : this.herd.near(p.cx, p.foot);
      const car = who || pet || best ? null : this.mech.call();
      this.focus = who || pet ? null : best;
      const key = this.input.usingPad ? 'Y' : this.ui.isTouch ? 'Tap' : primaryKey('interact');
      this.ui.setHint(who ? `${key} — ${who.verb ? who.verb : who.kind === 'trader' ? 'Trade with the caravan' : who.who && !who.lost ? `Speak with ${personOf(who.who).name}` : 'Speak to it'}` : pet ? `${key} — ${this.herd.verb(pet)}` : best ? `${key} — ${best.verb}` : car ? `${key} — Call the platform` : null);
    }
    return !!best;
  }
  act(): void { const who = this.town.near(this.me.cx, this.me.foot); if (who) { this.town.talk(who); return; } const pet = this.herd.near(this.me.cx, this.me.foot); if (pet) { this.herd.stroke(pet); return; } if (this.focus) { this.touch(this.focus.t); return; } const car = this.mech.call(); if (car) this.mech.summon(car); }
  /** Does what a thing is for. */
  touch(t: Placed): void {
    const { s, w } = this;
    const o = objOf(t.k);
    if (t.id === this.guide.at?.id) this.guide.did('use');
    const d = (t.d ??= {});
    if (d.lock) {
      const key = String(d.lock);
      if (!take(s.me.bag, key, 1)) { this.hands.say(`It wants the ${itemOf(key).name.toLowerCase()}. ${itemOf(key).note}`); return; }
      delete d.lock;
      w.bar(t);
      const z = w.sites.find((q) => t.c >= q.c && t.c < q.c + q.w && t.r >= q.r && t.r < q.r + q.h);
      if (z) { z.open = true; for (const q of w.things.values()) if (q.d?.lock && q.c >= z.c && q.c < z.c + z.w && q.r >= z.r && q.r < z.r + z.h) { delete q.d.lock; w.bar(q); } }
      this.sfx('gate');
      this.first('unlock');
      tally(s, 'unlocked');
      return;
    }
    if (d.sealed || d.glyph !== undefined) { this.vaults.touch(t); return; }
    if (this.hands.item?.use === 'ribbon' && (answers(o) || pulls(o))) { this.panels.ribbon(t); return; }
    switch (t.k) {
      case 'lever': if (d.ribbon) this.mech.pull(t); else this.panels.ribbon(t); return;
      case 'floor-plate': case 'dusk-eye': this.panels.ribbon(t); return;
      case 'hatch': this.mech.gate(t, !d.open); return;
      case 'ropeway': if (!this.mech.ride(t)) this.hands.say('No second post in sight. They reach sixty paces.'); return;
      case 'hearth': this.tend(t); return;
      case 'waylight': if (d.out) { delete d.out; this.read(); this.sfx('flare'); return; } this.panels.ways(t); return;
      case 'gate': { const list = [...w.things.values()].filter((q) => q.k === 'gate'); if (list.length < 2) { this.hands.say('It has nothing to answer it yet. Build a second.'); return; } const q = list[(list.indexOf(t) + 1) % list.length]!; this.jump(q.c + 1, q.r + 3); return; }
      case 'well-winch': this.panels.well(); return;
      case 'counter': this.panels.stall(); return;
      case 'keepsake-table': this.panels.table(); return;
      case 'lore-stone': if (d.clue) { this.vaults.stone(t); return; } this.panels.lore(Number(d.line ?? 0)); if (!d.read) { d.read = true; tally(s, 'stones'); if (roll(s) < 0.5) this.drop('memory-splinter', 1, t.c * 16 + 8, t.r * 16); } return;
      case 'well-bell': {
        const l = w.landings.find((q) => Math.abs(q.c - t.c) < 14 && Math.abs(q.r - t.r) < 10);
        this.sfx('deepBell');
        this.feel.shake(0.3);
        for (let i = 0; i < 3; i++) this.burst(t.c * 16 + 8, t.r * 16 + 10, 18, ['#ffd98a', '#fff6d8'], 60 + i * 30, 0);
        if (l && !l.rung) { l.rung = true; if (!s.bells.includes(l.stratum)) s.bells.push(l.stratum); const st = STRATA.find((q) => q.id === l.stratum)!; this.ui.showTitle(`The bell of ${st.name}`, 'The winch above has heard it.', undefined, undefined, 'triumph'); this.warm(1); this.heal(2); this.goals(); void this.save(); }
        return;
      }
      case 'keeper-seal': this.wild.wake(t); return;
      case 'road-door': this.panels.ask('The East Road', 'The door stands open. Your world is written down and waits for you.', 'Leave', () => void this.leave()); return;
      case 'satchel-lost': { let n = 0; const dear = (b: Slot | null | undefined): number => (b && itemOf(b.id).keepsake ? 0 : 1); t.bag!.sort((a, b) => dear(a) - dear(b)); t.bag!.forEach((b, i) => { if (!b) return; const left = add(s.me.bag, b.id, b.n); n += b.n - left; t.bag![i] = left ? { id: b.id, n: left } : null; }); this.sfx('chest'); if (!t.bag!.some(Boolean)) { w.take(t); this.note('coin-purse', 'All of it, just as you left it.'); } else { t.d = { ...t.d, rest: 1 }; this.guide.again(); this.hands.say(n ? 'Your bag is full. The rest will wait.' : 'Your bag is full.'); } return; }
      case 'telescope': { const left = s.star.day - s.day; this.ui.say('Telescope', [left < 0 ? 'Nothing moves up there tonight.' : left === 0 ? `A star falls tonight, ${s.star.c * 16 > this.me.cx ? 'to the east' : 'to the west'}.` : `A star will fall in ${left} ${left === 1 ? 'night' : 'nights'}, ${s.star.c * 16 > this.me.cx ? 'to the east' : 'to the west'}.`], () => undefined); return; }
      case 'tall-clock': this.sfx('chime'); this.note('tall-clock', `It is ${this.hud.clock()}, and nobody can say otherwise.`); return;
      case 'bathtub': if (s.told.includes(`bath:${s.day}`)) { this.hands.say('The water has gone cold. Tomorrow.'); return; } s.told = s.told.filter((q) => !q.startsWith('bath:')); s.told.push(`bath:${s.day}`); this.heal(99); this.warm(1); this.sfx('undertow'); this.note('bathtub', 'An hour, or what felt like one.'); return;
      case 'assembler': this.panels.machine(t); return;
      case 'camp-ring': if (take(s.me.bag, 'wood', 3) < 3) { this.hands.say('It wants three wood.'); return; } d.lit = true; this.sfx('flare'); this.warm(0.5); return;
      case 'wayboard': this.panels.board(); return;
      case 'crop': this.hands.gather(t, 1); return;
      default:
    }
    if (o.tags.includes('cache') && t.k !== 'urn') { this.loot(t); return; }
    if (o.tags.includes('bed')) { this.sleep(t); return; }
    if (o.shows) { this.panels.shelf(t); return; }
    if (o.station) { this.panels.craft(o.station); return; }
    if (o.slots) { this.panels.chest(t); return; }
    if (d.out) { delete d.out; this.sfx('kindle'); this.changed(); return; }
    if (o.machine && o.machine.turn < 0) { d.off = !d.off; this.sfx('bolt'); return; }
    if (o.tags.includes('music')) { this.sfx(t.k === 'organ' ? 'relic' : 'chime'); this.burst(t.c * 16 + o.w * 8, t.r * 16, 10, ['#ffd98a', '#a9e6ff'], 30, 40); return; }
    if (o.tags.includes('seat')) { const p = this.me; p.place(t.c * 16 + o.w * 8 - 5, (t.r + o.h) * 16 - 22); p.sitting = true; return; }
    if (o.wild?.tool === 'hand') { this.hands.gather(t, 1); return; }
  }
  // ── The fire ───────────────────────────────────────────────────────────────
  private fireVerb(): string | null {
    const { s } = this;
    const list = offerable(s, this.bags());
    if (list.length) return `Give ${list.map(([id, n]) => `${n} ${itemOf(id).name.toLowerCase()}`).join(' and ')}`;
    if (!waits(s, this.folk)) return 'Let it grow';
    const want = wants(s)[0];
    return !this.opened('burn') && want ? null : 'Look into the fire';
  }
  /** Gives it what it asks for; when there is nothing to give, looks into it. */
  tend(t: Placed): void {
    const { s } = this;
    if (this.kindling > 0) return;
    const got = feed(s, this.bags());
    if (got.length) {
      const [tx, ty] = [t.c * 16 + 24, t.r * 16 + 30];
      let k = 0;
      for (const [id, n] of got) for (let i = 0; i < Math.min(9, n); i++) this.flights.push({ id, t: -0.075 * k++, x: this.me.cx, y: this.me.cy - 6, tx: tx + (Math.random() - 0.5) * 10, ty });
      this.kindling = 0.075 * k + 0.5;
      this.hud.held(false);
      this.guide.again();
      return;
    }
    if (!waits(s, this.folk)) { this.kindle(); return; }
    if (this.opened('burn')) { this.panels.hearth(); return; }
    this.nudge = 0.4;
    this.sfx('deny');
  }
  /** What is still in the air, and what the fire does when it has it all. */
  private burnt(dt: number): void {
    this.nudge = Math.max(0, this.nudge - dt);
    for (let i = this.flights.length - 1; i >= 0; i--) { const q = this.flights[i]!; q.t += dt; if (q.t < 0.5) continue; this.flights.splice(i, 1); this.sfx('kindle'); this.burst(q.tx, q.ty - 6, 9, ['#ffe9a8', '#ffb45e', '#ff8a34'], 50, 50); this.changed(); }
    if (this.kindling <= 0 || (this.kindling -= dt) > 0) return;
    this.sfx('flare');
    this.feel.shake(0.12);
    this.read();
    this.goals();
    if (!waits(this.s, this.folk)) this.kindle(); else void this.save();
  }
  /** A size larger. */
  kindle(): void {
    const { s } = this;
    if (!grow(s, this.folk)) return;
    const at = HEARTH[s.hearth.level - 1]!;
    // The first Tide leaves time to get ready for it.
    if (s.hearth.level === 3) s.tide.next = Math.max(s.tide.next, s.day + 3);
    this.read();
    const h = this.hearthAt();
    if (h) for (let i = 0; i < 3; i++) this.burst(h.x, h.y - 8, 40, ['#ffe9a8', '#ffb45e', '#ff8a34', '#ffffff'], 90 + i * 60, 50);
    this.sfx('levelup');
    this.feel.shake(0.5);
    this.hud.opened(s.hearth.level, at);
    this.stood = s.hearth.level;
    this.first(`level:${s.hearth.level}`);
    this.goals();
    this.hud.bar();
    void this.save();
  }
  /** The size of the fire one has last seen it grow to. */
  private stood = 0;
  /** A friend has fed it, and it is a size larger. */
  private grown(): void {
    const { level } = this.s.hearth;
    const at = HEARTH[level - 1];
    if (!at || level <= this.stood) return;
    this.stood = level;
    this.read();
    const h = this.hearthAt();
    if (h) for (let i = 0; i < 3; i++) this.burst(h.x, h.y - 8, 40, ['#ffe9a8', '#ffb45e', '#ff8a34', '#ffffff'], 90 + i * 60, 50);
    this.sfx('levelup');
    this.hud.opened(level, at);
    this.goals();
    this.hud.bar();
  }
  /** Something is on its way into the fire. */
  get feeding(): boolean { return this.kindling > 0; }
  /** Everything the fire is waiting for, for the picture over it. */
  get hungry(): ReturnType<typeof wants> { return asks(this.s).length ? wants(this.s) : []; }

  /** An old chest, opened once. What it holds was settled when the world was. */
  private loot(t: Placed): void {
    const { s } = this;
    const d = t.d!;
    if (d.open) return;
    together(s, this.w.things.values(), t);
    const tier = Math.max(0, Math.min(LOOT.length - 1, Number(d.tier ?? 0)));
    const table = LOOT[tier]!;
    // Its own dice, from where it stands: the same chest in the same seed holds the same things.
    let q = (Math.imul(t.c, 73856093) ^ Math.imul(t.r, 19349663) ^ s.seed) >>> 0;
    const dice = () => { q = (Math.imul(q ^ (q >>> 15), 2246822519) + 0x9e3779b9) >>> 0; q ^= q >>> 13; return (q >>> 0) / 4294967296; };
    const pick = (list: readonly { id: string; n: readonly [number, number]; w: number }[]) => { let k = dice() * list.reduce((a, b) => a + b.w, 0); const row = list.find((r) => (k -= r.w) <= 0) ?? list[0]!; return [row.id, row.n[0] + Math.floor(dice() * (row.n[1] - row.n[0] + 1))] as const; };
    const got: [string, number][] = [];
    const n = table.picks[0] + Math.floor(dice() * (table.picks[1] - table.picks[0] + 1));
    for (let i = 0; i < n; i++) got.push([...pick(table.common)]);
    if (dice() < table.fineChance + this.q.luck * 0.3) got.push([...pick(table.fine)]);
    if (dice() < table.curio) { const list = [...this.curios]; if (list.length) got.push([list[Math.floor(dice() * list.length)]!, 1]); }
    // Keys and plans do not depend on luck.
    const sure = SURE[tier]!.filter((id) => !s.known.includes(id));
    if (sure.length && (tally(s, `chest:${tier}`) % 2 === 1 || d.keep !== undefined)) got.push([sure[0]!, 1]);
    if (d.keep) got.push([String(d.keep), 1]);
    d.open = true;
    const x = t.c * 16 + objOf(t.k).w * 8;
    const y = t.r * 16 - 2;
    for (const [id, k] of got) { this.drops.push({ id, n: k, x, y, vx: (Math.random() - 0.5) * 110, vy: -110 - Math.random() * 70, t: -0.35, px: x, py: y }); }
    this.glint(table.glints[0] + Math.floor(dice() * (table.glints[1] - table.glints[0] + 1)), x, y - 6);
    this.sfx('chest');
    if (d.keep || got.some(([id]) => ['trinket', 'weapon', 'plan'].includes(itemOf(id).kind))) this.sfx('relic');
    this.burst(x, y, 24, ['#ffe9a8', '#ffffff', '#ffb45e'], 80, 50);
    tally(s, 'chests');
    this.first('chest');
  }
  private get curios(): string[] { return CURIOS; }

  // ── Camera, music, hands on the keys ───────────────────────────────────────
  size(): void {
    const vp = this.ui.viewport;
    const portrait = vp.clientHeight > vp.clientWidth * 1.15;
    const h = this.ui.isTouch && portrait ? vp.clientHeight * 0.66 : vp.clientHeight;
    this.r.resize(vp.clientWidth, h, portrait, Infinity, getSettings().zoom);
    this.view.size();
    this.hud.size();
  }
  private frame(dt: number, snap: boolean): void {
    const { cam, me: p, r, w } = this;
    cam.px = cam.x;
    cam.py = cam.y;
    const ahead = this.hands.build ? 0 : p.facing * 22;
    const look = this.hands.pointer && !snap ? { x: (this.hands.pointer.x - r.w / 2) * 0.12, y: (this.hands.pointer.y - r.h / 2) * 0.12 } : { x: 0, y: 0 };
    const tx = Math.max(0, Math.min(w.cols * 16 - r.w, p.cx - r.w / 2 + ahead + look.x));
    // Out under the sky the view stands higher: there is more to see above the grass than below it.
    // Building with thumbs, the bar takes the lower part of the picture, so the ground comes up over it.
    const up = this.hands.build && this.ui.isTouch ? 0.42 : p.foot / 16 < w.top[Math.max(0, Math.min(w.cols - 1, Math.floor(p.cx / 16)))]! + 3 ? 0.68 : 0.56;
    const ty = Math.max(0, Math.min(w.rows * 16 - r.h, p.cy - r.h * up + look.y));
    if (snap) { cam.x = cam.px = tx; cam.y = cam.py = ty; return; }
    cam.x += (tx - cam.x) * Math.min(1, dt * 7);
    cam.y += (ty - cam.y) * Math.min(1, dt * (Math.abs(ty - cam.y) > 60 ? 12 : 6));
  }
  music(): void {
    const { s } = this;
    const place = this.placeOf(Math.floor(this.me.cx / 16), Math.floor(this.me.cy / 16));
    const id: MusicId = this.wild.keeper ? (['bride', 'gallows', 'choir', 'marrow', 'god', 'god'] as const)[Math.max(0, STRATA.findIndex((q) => q.keeper === this.wild.keeper!.k.id))]! : this.wild.tide ? 'vermin' : place.deep ? (place.n <= 10 ? 'feilheim-below' : place.n <= 12 ? 'nave' : 'dark') : this.night && s.stall.open && this.home ? 'tavern' : this.night ? 'vesperfen' : this.home ? 'feilheim' : ({ mead: 'shore', rust: 'gallowmarch', frost: 'stjernheim', mire: 'vesperfen', ribs: 'nave', glass: 'stjernheim', petal: 'orchard', cinder: 'gallowmarch' } as Record<string, MusicId>)[place.id] ?? 'shore';
    if (id === this.track) return;
    this.track = id;
    wantMusic(id);
  }
  private toView(e: { clientX: number; clientY: number }): { x: number; y: number } { const b = this.r.canvas.getBoundingClientRect(); return { x: ((e.clientX - b.left) / b.width) * this.r.w, y: ((e.clientY - b.top) / b.height) * this.r.h }; }
  private wire(signal: AbortSignal): void {
    const { canvas } = this.r;
    const h = this.hands;
    const down = (e: PointerEvent) => {
      if (this.busy) { if (this.ui.busy && !this.ui.panelOpen) this.ui.advance(); return; }
      h.pointer = this.toView(e);
      h.find(false, false);
      this.input.usingPad = false;
      // A hand that is held down goes on, even where the pointer slides over the bar.
      if (e.pointerType === 'mouse' && e.isTrusted) try { canvas.setPointerCapture(e.pointerId); } catch { /* it was let go of already */ }
      if (e.button === 0) {
        // A click on somebody speaks to them; on anything else it is the hands' to find out what is meant.
        const who = h.build ? null : this.town.near(h.at.x, h.at.y + 10, 16);
        if (who && Math.hypot(who.x - this.me.cx, who.y - this.me.foot) < 110) { this.town.talk(who); return; }
        h.press = h.poked = true;
      } else if (e.button === 2) {
        if (h.build) { if (h.build.drag) h.build.drag = null; else h.unbuild(h.at.c, h.at.r, true); return; }
        const t = this.w.any(h.at.c, h.at.r);
        const who = this.town.near(h.at.x, h.at.y + 10, 16);
        if (who && Math.hypot(who.x - this.me.cx, who.y - this.me.foot) < 110) this.town.talk(who);
        else if (t && this.verb(t) && Math.hypot(h.at.x - this.me.cx, h.at.y - this.me.cy) < 110) this.touch(t);
        else h.strike();
      } else if (e.button === 1) { e.preventDefault(); this.pick(); }
    };
    canvas.addEventListener('pointerdown', down, { signal });
    canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || h.press || h.build) { h.pointer = this.toView(e); if (e.pointerType === 'mouse') this.input.usingPad = false; } }, { signal });
    const up = (e: PointerEvent | null) => { if (e && e.button === 2) return; if (h.press && h.build?.drag) h.release(); h.press = false; if (e && e.pointerType !== 'mouse' && !h.build) h.pointer = null; };
    window.addEventListener('pointerup', up, { signal });
    window.addEventListener('pointercancel', () => up(null), { signal });
    window.addEventListener('blur', () => { h.press = false; if (h.build) h.build.drag = null; }, { signal });
    canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { h.pointer = null; h.press = false; } }, { signal });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    canvas.addEventListener('wheel', (e) => { if (this.busy || !e.deltaY) return; e.preventDefault(); this.step1(Math.sign(e.deltaY)); }, { signal, passive: false });
    window.addEventListener('keydown', (e) => {
      if (this.input.uiCapture || e.repeat || e.ctrlKey || e.metaKey || this.ui.panelOpen) return;
      const slot = e.code === 'Digit0' ? 9 : hotbarIndex(e.code);
      if (slot >= 0) { e.preventDefault(); if (h.build) this.setBuild(null); this.select(slot); this.sfx('notch'); }
      else if (e.code === 'KeyB') { e.preventDefault(); if (h.build) this.setBuild(null); else this.page('build'); }
      else if (e.code === 'KeyT' || e.code === 'KeyO') { e.preventDefault(); this.page('make'); }
      else if (e.code === 'KeyG') { e.preventDefault(); this.page('book'); }
      // The keys take the hand back from a pointer that lies still.
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) h.pointer = null;
    }, { signal });
    window.addEventListener('keyup', (e) => { if (e.code === 'KeyF') { if (h.build?.drag) h.release(); h.press = false; } }, { signal });
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyF' && !e.repeat && !this.busy && !this.input.uiCapture) h.press = true; }, { signal });
    // The key that opened a window has done its work, and must not shut it again.
    window.addEventListener('keydown', (e) => { if (this.ui.panelOpen && !e.defaultPrevented) { this.ui.trapFocus(e); if (this.panels.key(e)) e.preventDefault(); } }, { signal });
    // While a window is open the keys are its own; the few that open and shut windows still come through here.
    this.input.onAction = (a) => { if (this.ui.panelOpen) this.panels.meta(a); };
    const ro = new ResizeObserver(() => this.size());
    ro.observe(this.ui.viewport);
    signal.addEventListener('abort', () => ro.disconnect());
    signal.addEventListener('abort', onSettingsChange(() => this.size()));
    this.ui.root.addEventListener('g-change', (e) => applySettingChange((e as CustomEvent<WidgetChange>).detail), { signal });
    // Friends go on playing while one looks at something else, so the world does as well, only without a picture.
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.company) this.loop.unseen(); else this.loop.stop(); this.deafen(); void this.save(); } else this.loop.start(); }, { signal });
    window.addEventListener('pagehide', () => void this.save(), { signal });
    usePads(signal, (f) => this.pad(f), () => { this.input.pad(new Set(), []); });
  }
  /** Holds the kind of thing under the pointer, if one has it. */
  private pick(): void { const h = this.hands; const n = this.w.get(h.at.c, h.at.r); const t = this.w.any(h.at.c, h.at.r); const id = t ? t.k : n ? [...new Set(this.s.me.bag.flatMap((b) => (b && itemOf(b.id).tile === n ? [b.id] : [])))][0] : undefined; const i = this.s.me.bag.findIndex((b) => b?.id === id); if (id && i >= 0) { if (i < PLAYER.hot) this.select(i); else { const { bag, hot } = this.s.me; [bag[i], bag[hot]] = [bag[hot]!, bag[i]!]; this.hud.held(); } } }
  private pad(f: PadFrame): void {
    if (f.used) this.input.usingPad = true;
    if (this.ui.panelOpen) { if (f.pressed.has('b')) { this.panels.back(); return; } if (this.panels.padKey(f)) return; this.ui.padNav(f); return; }
    if (f.pressed.has('menu')) { this.panels.pause(); return; }
    const { held, pressed } = padActions(f);
    // The right stick is the hand's reach; the left trigger holds the button.
    const h = this.hands;
    if (Math.hypot(f.state.rx, f.state.ry) > 0.25) h.pointer = { x: this.me.cx - this.cam.x + f.state.rx * 88, y: this.me.cy - this.cam.y + f.state.ry * 88 }; else if (this.input.usingPad) h.pointer = null;
    const use = held.has('use');
    if (use && !h.press) h.press = true; else if (!use && h.press && this.input.usingPad) { if (h.build?.drag) h.release(); h.press = false; }
    if (f.state.ly < -0.6) held.add('up');
    this.input.pad(held, pressed);
  }
}
const CURIOS: string[] = [];
export function setCurios(list: readonly string[]): void { CURIOS.splice(0, CURIOS.length, ...list); }
