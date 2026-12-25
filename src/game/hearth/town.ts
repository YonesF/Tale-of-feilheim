/**
 * The people of the homestead (T-176): the lost who come to the stall by night, those among them who have remembered who
 * they were and stayed, and the caravan. Nobody here can be hurt, and nobody needs feeding.
 */
import { DAY, HEARTH, STALL } from './data/balance.ts';
import { itemOf } from './data/items.ts';
import { objOf } from './data/objects.ts';
import { GUESTS, PEOPLE, personOf, WANTS } from './data/people.ts';
import { take } from './rules/bag.ts';
import { bedFor } from './rules/rooms.ts';
import { choose, giveBack, guestCount, HANDS, newGuest, packOf, restock, sell, shown, stallHours, type Buyer, type Choice } from './rules/trade.ts';
import { beckons } from './rules/smoke.ts';
import { isTide } from './rules/day.ts';
import { credit } from './rules/ledger.ts';
import { CREDIT } from './data/ledger.ts';
import { folkOf, roll, tally } from './state.ts';
import type { HearthGame } from './game.ts';
import type { Track } from './net/track.ts';
import type { Placed } from './world.ts';

export type Mood = 'glad' | 'fair' | 'dear' | 'no' | 'poor' | 'hush' | 'talk';
export interface Walker {
  readonly id: number;
  /** One of the twelve, or nobody in particular. */
  readonly who: string | null;
  readonly look: string;
  lost: boolean;
  readonly kind: 'guest' | 'folk' | 'trader' | 'passer';
  /** A creature instead of a person; how fast; what hangs about it; and what one may do with it, for those of events.ts. */
  beast?: string;
  pace?: number;
  pale?: boolean;
  lamp?: boolean;
  warm?: boolean;
  cart?: boolean;
  verb?: string | undefined;
  kind2?: 'fly' | undefined;
  air?: number;
  x: number;
  y: number;
  px: number;
  py: number;
  dir: 1 | -1;
  t: number;
  walk: boolean;
  doing: 'go' | 'look' | 'wait' | 'leave' | 'work' | 'rest' | 'idle';
  to: number;
  toRow: number;
  fade: number;
  stuck: number;
  buyer?: Buyer;
  choice?: Choice | null;
  bubble?: { icon?: string; mood?: Mood; text?: string; t: number };
  at?: number;
  said: number;
  /** Somebody in a friend's game (T-180): whose, where they are there, how long ago one heard of them, and what they would buy. */
  far?: number;
  track?: Track;
  heard?: number;
  wish?: string;
}
const LOOKS = ['guest-shawl', 'guest-tall', 'guest-child', 'guest-old', 'guest-broad', 'guest-lady'];
let nextId = 1;
export class Town {
  readonly walkers: Walker[] = [];
  private came = 0;
  private wait = 6;
  private checkT = 3;
  /** Set each day the caravan stands by. */
  private trader = 0;
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }
  counter(): Placed | null { const { g } = this; if (!g.counterId) return null; const t = g.w.things.get(g.counterId); return t && g.mem.has(t.c, t.r) ? t : null; }
  get open(): boolean { return this.g.s.stall.open && this.g.s.hearth.level >= 2 && !!this.counter(); }
  /** Keepsakes of others that are here: on the shelves or in the bag. */
  private mine(all = false): string[] { const { g } = this; const list = shown(g.w).map((q) => q.it.id); if (all && g.company) for (const f of g.company.friends.values()) list.push(...f.keeps); for (const b of [g.s.me.bag, ...this.stores().map((t) => t.bag!)]) for (const q of b) if (q) list.push(q.id); return [...new Set(list)].filter((id) => itemOf(id).keepsake); }
  /** The chests of the house: what lies in them is at hand here too. */
  private stores(): Placed[] { return this.g.homeThings.filter((t) => { const { tags } = objOf(t.k); return !!t.bag && tags.includes('store') && !tags.includes('lost'); }); }
  theirs(who: string): string[] { return this.mine().filter((id) => itemOf(id).keepsake!.of === who); }
  /** Of whoever has not moved in: whether somebody may still come for theirs tonight, and how much the one who is nearest to it has back or would get. */
  get hopes(): { readonly due: boolean; readonly kept: number } {
    const { s } = this.g;
    const away = (who: string) => !s.folk[who]?.home && (s.folk[who]?.back ?? 0) < 3;
    const mine = this.mine(true).map((id) => itemOf(id).keepsake!.of);
    const owners = [...new Set(mine)].filter(away);
    const all = [...new Set([...owners, ...Object.keys(s.folk).filter(away)])];
    const here = (who: string) => this.walkers.some((q) => q.who === who && q.kind === 'guest' && q.doing !== 'leave');
    return { due: owners.some((who) => here(who) || !s.told.includes(`came:${who}:${s.day}`)), kept: Math.max(0, ...all.map((who) => (s.folk[who]?.back ?? 0) + mine.filter((q) => q === who).length)) };
  }
  /** The row of a floor to stand on near a point, or null. */
  private floor(x: number, row: number, up = 3, down = 6): number | null {
    const { w } = this.g;
    const c = Math.max(1, Math.min(w.cols - 2, Math.floor(x / 16)));
    for (let k = 0; k <= Math.max(up, down); k++) for (const r of k ? [row + k, row - k] : [row]) if (r > 3 && (r <= row ? row - r <= up : r - row <= down) && !w.solid(c, r) && !w.solid(c, r - 1) && (w.solid(c, r + 1) || w.forPlayer.cell(c, r + 1) !== 0)) return r;
    return null;
  }
  private add(q: Partial<Walker> & Pick<Walker, 'look' | 'kind' | 'x' | 'y'>): Walker { const w: Walker = { id: nextId++, who: null, lost: true, dir: 1, t: Math.random() * 3, walk: false, doing: 'go', to: q.x, toRow: Math.floor((q.y - 1) / 16), fade: 0, stuck: 0, said: 0, px: q.x, py: q.y, ...q }; this.walkers.push(w); return w; }

  /** Somebody who belongs to a happening, not to the place. */
  passer(q: Partial<Walker> & Pick<Walker, 'look' | 'x' | 'y'>): Walker { return this.add({ kind: 'passer', ...q }); }
  floorTry(x: number, row: number, up = 3, down = 6): number | null { return this.floor(x, row, up, down); }
  floorAt(x: number, row: number): number { return this.floor(x, row, 12, 12) ?? row; }
  /** The better things in the back of a cart. */
  wares(n: number): [string, number][] { const { s } = this.g; return packOf(s, s.bells.length + 2).sort((a, b) => itemOf(b[0]).worth * b[1] - itemOf(a[0]).worth * a[1]).slice(0, n); }
  step(dt: number): void {
    const { company, leads } = this.g;
    // Among friends whoever lives here lives in the host's game, and the others see them walk.
    if (leads) { this.checkT -= dt; if (this.checkT <= 0) { this.checkT = 4; this.settle(); } this.guests(dt); }
    for (const q of this.walkers) if (q.far === undefined) this.go(q, dt); else if (company) company.village.follow(q, dt); else q.fade = -1;
    for (let i = this.walkers.length - 1; i >= 0; i--) if (this.walkers[i]!.fade < 0) this.walkers.splice(i, 1);
  }
  /** Those who live here, and the caravan, are where they should be. */
  private settle(): void {
    const { g } = this;
    const { s } = g;
    if (!g.mem.lit.length) { for (const q of this.walkers) q.fade = Math.min(q.fade, 0.2); return; }
    for (const p of PEOPLE) {
      const f = folkOf(s, p.id);
      if (!f.home && f.back >= 2) {
        const bed = bedFor(g.w, g.rooms, s.folk, p.wants);
        const level = HEARTH[s.hearth.level - 1]!;
        if (bed && Object.values(s.folk).filter((q) => q.home).length < Math.max(2, level.folk + 3)) {
          f.home = true;
          f.bed = bed;
          tally(s, 'neighbours');
          this.stays(p.id);
          g.first('neighbour');
          g.changed();
        }
      }
      if (f.home && !g.w.things.has(f.bed)) { const bed = bedFor(g.w, g.rooms, s.folk, p.wants); if (bed) f.bed = bed; }
      if (f.home && !this.walkers.some((q) => q.who === p.id)) { const b = g.w.things.get(f.bed) ?? g.hearthThing(); if (b) this.add({ who: p.id, look: p.id, lost: false, kind: 'folk', x: b.c * 16 + 16, y: (b.r + objOf(b.k).h) * 16, doing: 'idle' }); }
    }
    // The Long Caravan: every fourth day, from first light to dusk.
    const day = s.hearth.level >= 4 && s.day % 4 === 0 && g.hour > 0.05 && g.hour < DAY.dusk;
    const here = this.walkers.find((q) => q.kind === 'trader');
    if (day && !here && this.trader !== s.day) { const h = g.hearthThing(); if (h) { this.trader = s.day; const x = (h.c + 1.5) * 16 - 220; const r = this.floor(x, h.r + 2, 14, 14); if (r !== null) { const q = this.add({ look: 'guest-broad', lost: false, kind: 'trader', x, y: (r + 1) * 16, to: (h.c - 4) * 16, toRow: h.r + 2, doing: 'go' }); q.at = 0; if (!s.told.includes(`pack:${s.day}`)) { s.told = s.told.filter((z) => !z.startsWith('pack:') && !z.startsWith('goods:')); s.told.push(`pack:${s.day}`, `goods:${JSON.stringify(packOf(s, s.bells.length + 2))}`); } g.note('coin-purse', 'The Long Caravan has found your light.'); g.first('caravan'); } } }
    if (here && !day && here.doing !== 'leave') { here.doing = 'leave'; here.to = here.x - 260; }
  }
  stays(who: string): void { const { g } = this; const p = personOf(who); g.sfx('levelup'); g.ui.showTitle(`${p.name} stays`, p.does, undefined, undefined, 'triumph'); g.note('timber-bed', `${p.name} has moved in.`); }
  /** What the caravan carries today. */
  goods(): [string, number][] { const q = this.g.s.told.find((z) => z.startsWith('goods:')); try { return q ? (JSON.parse(q.slice(6)) as [string, number][]) : []; } catch { return []; } }
  setGoods(list: [string, number][]): void { const { s } = this.g; s.told = s.told.filter((z) => !z.startsWith('goods:')); s.told.push(`goods:${JSON.stringify(list)}`); }

  // ── The stall by night ─────────────────────────────────────────────────────
  private guests(dt: number): void {
    const { g } = this;
    const { s } = g;
    const now = this.open && stallHours(g.hour) && !g.wild.tide;
    if (!now) { this.wait = Math.min(this.wait, 2); if (!stallHours(g.hour)) { this.came = Number(s.told.find((q) => q.startsWith(`guests:${s.day}:`))?.split(':')[2] ?? 0); } for (const q of this.walkers) if (q.kind === 'guest' && q.doing !== 'leave') this.away(q); return; }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.setOut();
    const lures = [...g.w.things.values()].filter((t) => t.k === 'soul-lure' && t.d?.on).length;
    const signs = [...g.w.things.values()].filter((t) => t.k === 'shop-sign' && g.mem.has(t.c, t.r)).length;
    const most = guestCount(s, g.power, lures) + Math.min(3, signs) + beckons(g.w);
    const inside = this.walkers.filter((q) => q.kind === 'guest').length;
    this.wait = (STALL.every * (0.6 + roll(s) * 0.7) * 6) / Math.max(5, most);
    if (this.came >= most || inside > 6) return;
    const mine = this.mine(true);
    const goods = shown(g.w);
    if (!goods.length && !mine.length) return;
    const here = new Set(this.walkers.flatMap((q) => (q.who ? [q.who] : [])));
    const b = newGuest(s, mine, here);
    if (g.power['nature:bone']) b.left++;
    this.came++;
    s.told = s.told.filter((q) => !q.startsWith('guests:'));
    s.told.push(`guests:${s.day}:${this.came}`);
    const at = this.counter()!;
    const side = roll(s) < 0.5 ? -1 : 1;
    const x = at.c * 16 + 24 + side * (190 + roll(s) * 60);
    const row = this.floor(x, at.r + 1, 16, 16) ?? at.r + 1;
    const q = this.add({ who: b.who, look: b.who ?? (b.keen ? 'guest-lady' : LOOKS[Math.floor(roll(s) * LOOKS.length)]!), lost: true, kind: 'guest', x, y: (row + 1) * 16, buyer: b, doing: 'go' });
    if (b.keen) { q.said = 1; g.note('coin-purse', 'Somebody in good gloves is walking along the shelves. A collector.'); g.sfx('chime'); }
    this.next(q);
    g.first('guest');
  }
  private next(q: Walker): void {
    const { g } = this;
    const { s } = g;
    const goods = shown(g.w);
    // Whose own thing is in the house has no eye for the shelves, unless it stands there.
    const own = !!q.who && this.mine(true).some((id) => itemOf(id).keepsake!.of === q.who);
    q.choice = own && !goods.some((k) => k.it.keepsake?.of === q.who) ? null : choose(s, q.buyer!, goods, g.power);
    if (q.choice) { const t = q.choice.at.shelf; q.doing = 'go'; q.to = (t.c + objOf(t.k).w / 2) * 16 + (roll(s) - 0.5) * 10; q.toRow = t.r + objOf(t.k).h - 1; return; }
    if (own) { const c = this.counter()!; q.doing = 'go'; q.choice = null; q.to = c.c * 16 + 58; q.toRow = c.r + 1; return; }
    this.away(q);
  }
  private away(q: Walker): void { if (q.far !== undefined) { this.g.company?.village.ask(q, 'away'); return; } const c = this.counter(); q.doing = 'leave'; q.to = q.x + (c && q.x < c.c * 16 ? -1 : 1) * 170; q.choice = undefined; }
  private arrive(q: Walker): void {
    const { g } = this;
    q.walk = false;
    if (q.kind === 'trader' || q.kind === 'passer') { if (q.doing !== 'leave') q.doing = 'idle'; q.t = 0; return; }
    if (q.kind === 'folk') { q.doing = q.doing === 'rest' ? 'rest' : 'work'; q.t = 0; return; }
    if (q.doing === 'leave') return;
    if (q.who && (!q.choice || q.choice.own)) {
      q.doing = 'wait';
      q.t = 0;
      const id = q.choice?.own ? q.choice.at.it.id : this.mine(true).find((k) => itemOf(k).keepsake!.of === q.who)!;
      q.bubble = { icon: id, mood: 'hush', t: 999 };
      if (!q.said) { q.said = 1; g.sfx('chime'); g.note(id, `One of the lost stands before ${itemOf(id).name.toLowerCase()}, and does not move. Go and speak to it.`); }
      return;
    }
    if (!q.choice) { this.away(q); return; }
    q.doing = 'look';
    q.t = 0;
    q.bubble = { icon: q.choice.at.it.id, t: 1.5 };
  }
  private decide(q: Walker): void {
    const { g } = this;
    const { s } = g;
    const o = q.choice!;
    const c = this.counter();
    const slot = o.at.shelf.bag?.[o.at.slot];
    if (!slot || slot.id !== o.at.it.id) { this.next(q); return; }
    if (o.buys) {
      const by = (p: { readonly cx: number; readonly foot: number }) => !!c && Math.abs(p.cx - (c.c * 16 + 24)) < 60 && Math.abs(p.foot - (c.r + 2) * 16) < 30;
      const served = by(g.me) || !!g.company?.friendly.some(by);
      const paid = sell(s, o.at, served, o.mood);
      q.buyer!.purse -= paid;
      q.bubble = { mood: o.mood === 'bargain' ? 'glad' : o.mood === 'dear' ? 'dear' : 'fair', t: 1.6 };
      g.coins(q.x, q.y - 26, paid);
      g.company?.tell('coins', [Math.round(q.x), Math.round(q.y - 26), paid]);
      g.first('sell');
    } else { q.bubble = { mood: o.mood === 'poor' ? 'poor' : 'no', t: 1.8 }; if (o.mood === 'never') credit(s, 'no'); }
    g.changedGoods();
    if (--q.buyer!.left > 0 || (!o.buys && roll(s) < 0.6)) { this.next(q); if (q.choice === null) this.away(q); } else this.away(q);
  }

  /** Before the lost come, whoever has a hand free sets out again what was sold. Once a day. */
  setOut(): void {
    const { g } = this;
    const { s } = g;
    if (!s.stall.keep || s.happened.shelves === s.day || Object.values(s.folk).filter((f) => f.home).length < HANDS) return;
    s.happened.shelves = s.day;
    const n = restock(s, g.w, [...g.w.things.values()].filter((t) => t.bag && g.lit(t) && objOf(t.k).tags.includes('store') && !objOf(t.k).tags.includes('lost')), (t) => g.lit(t));
    if (n) { g.note('shelf-plain', `The shelves have been filled again: ${n} thing${n > 1 ? 's' : ''}, out of the chests.`); g.changedGoods(); }
  }
  /** The rest of the night while its keeper sleeps: the same guests, the same prices, nobody at the counter. */
  overnight(sec: number): void {
    const { g } = this;
    const { s } = g;
    if (!this.open || !stallHours(Math.min(DAY.late - 0.05, Math.max(DAY.night, g.hour))) || isTide(s) || sec <= 0) return;
    const lures = [...g.w.things.values()].filter((t) => t.k === 'soul-lure' && t.d?.on).length;
    const signs = [...g.w.things.values()].filter((t) => t.k === 'shop-sign' && g.mem.has(t.c, t.r)).length;
    const most = guestCount(s, g.power, lures) + Math.min(3, signs) + beckons(g.w);
    this.setOut();
    for (; this.came < most; this.came++) {
      const goods = shown(g.w).filter((q) => g.mem.has(q.shelf.c, q.shelf.r));
      if (!goods.length) break;
      // Nobody of the twelve: they come when somebody is there to give them back what is theirs.
      const b = newGuest(s, [], new Set());
      if (g.power['nature:bone']) b.left++;
      for (; b.left > 0; b.left--) { const o = choose(s, b, goods, g.power); if (!o) break; const slot = o.at.shelf.bag?.[o.at.slot]; if (o.buys && slot?.id === o.at.it.id) b.purse -= sell(s, o.at, false, o.mood, CREDIT.overnight); }
    }
    s.told = s.told.filter((q) => !q.startsWith('guests:'));
    s.told.push(`guests:${s.day}:${this.came}`);
    for (const q of this.walkers) if (q.kind === 'guest') q.fade = -1;
    g.first('sell');
  }

  // ── Walking ────────────────────────────────────────────────────────────────
  private go(q: Walker, dt: number): void {
    const { g } = this;
    q.px = q.x;
    q.py = q.y;
    q.t += dt;
    if (q.bubble && (q.bubble.t -= dt) <= 0) delete q.bubble;
    const leaving = q.doing === 'leave';
    q.fade = leaving && Math.abs(q.x - q.to) < 40 ? q.fade - dt * 0.9 : Math.min(1, q.fade + dt * 0.8);
    if (q.fade < 0 || q.kind2 === 'fly') return;
    if (q.doing === 'look') { if (q.t > 1.7) this.decide(q); return; }
    if (q.doing === 'wait') { const f = g.company?.nearest(q.x, q.y, Math.abs(g.me.cx - q.x)); q.dir = (f ?? g.me).cx < q.x ? -1 : 1; if (g.hour > DAY.late - 0.03 || (q.kind === 'guest' && !this.mine(true).some((id) => itemOf(id).keepsake!.of === q.who))) this.away(q); return; }
    if (q.kind === 'folk') this.day(q);
    if (q.doing !== 'go' && q.doing !== 'leave' && q.doing !== 'rest') { q.walk = false; return; }
    const dx = q.to - q.x;
    const row = Math.floor((q.y - 1) / 16);
    if (Math.abs(dx) < 4 && (Math.abs(row - q.toRow) < 2 || leaving || q.stuck > 2)) { if (q.walk || q.doing === 'go') this.arrive(q); return; }
    const pace = q.pace ?? (q.kind === 'guest' ? 34 : 30) * (q.look === 'guest-old' ? 0.7 : q.look === 'guest-child' ? 1.25 : 1);
    q.dir = dx < 0 ? -1 : 1;
    const nx = q.x + q.dir * Math.min(Math.abs(dx), pace * dt);
    const r = this.floor(nx, row, q.beast ? 3 : 1, q.beast ? 5 : 3);
    if (r === null || Math.abs(dx) < 4) {
      // What they cannot walk round they have forgotten was there.
      q.stuck += dt;
      q.walk = false;
      if (q.stuck > 0.9) { q.fade -= dt * 2.6; if (q.fade <= 0.02) { let to = this.floor(q.to, q.toRow, 4, 5); if (to === null && q.kind === 'passer') { to = this.floor(q.to, (g.w.top[Math.floor(q.to / 16)] ?? q.toRow + 1) - 1, 12, 14); if (to === null) q.to += q.dir * 24; } if (to === null) { q.fade = leaving || q.kind === 'guest' ? -1 : 0.01; q.stuck = 0; if (q.kind === 'folk') q.doing = 'idle'; return; } q.x = q.px = q.to; q.y = q.py = (to + 1) * 16; q.toRow = to; q.stuck = 0; q.fade = 0.05; } }
      return;
    }
    q.stuck = 0;
    q.walk = true;
    q.x = nx;
    const want = (r + 1) * 16;
    q.y = Math.abs(want - q.y) > 40 ? want : q.y + Math.sign(want - q.y) * Math.min(Math.abs(want - q.y), Math.max(90, pace * 1.6) * dt);
  }
  /** What a neighbour does with the hours. */
  private day(q: Walker): void {
    const { g } = this;
    const { s } = g;
    const f = folkOf(s, q.who!);
    const night = g.hour > DAY.night + 0.06 && g.hour < DAY.late;
    const guard = q.who === 'garrick';
    if (guard) {
      const foe = g.wild.watchman(q.x, q.y - 14);
      if (foe) {
        q.doing = 'go'; q.to = foe.x - Math.sign(foe.x - q.x) * 14; q.toRow = Math.floor((foe.foot - 1) / 16);
        if (Math.abs(foe.x - q.x) < 24 && Math.abs(foe.foot - q.y) < 30 && q.t > 0.9) { q.t = 0; q.dir = foe.x < q.x ? -1 : 1; q.bubble = undefined; g.wild.hurtFoe(foe, 16 + s.hearth.level * (f.back >= 3 ? 10 : 5), q.x); }
        return;
      }
    }
    // On a feast day everybody is at the Hearth from the afternoon on.
    if (g.events.feast && !guard) {
      const h = g.hearthThing();
      if (h) { const n = PEOPLE.findIndex((p) => p.id === q.who); const x = (h.c + 1.5) * 16 + (n % 2 ? 1 : -1) * (34 + (n >> 1) * 17); if (q.doing !== 'go' && Math.abs(q.x - x) > 14) { q.doing = 'go'; q.to = x; q.toRow = h.r + 2; } else if (q.doing !== 'go') { q.doing = q.t % 9 < 5 ? 'idle' : 'work'; q.dir = q.x < (h.c + 1.5) * 16 ? 1 : -1; if (Math.random() < 0.002) q.bubble = { mood: 'glad', t: 1.4 }; } return; }
    }
    if (night && !guard && q.who !== 'corvin' && q.who !== 'halla') { if (q.doing !== 'rest') { const b = g.w.things.get(f.bed); if (b) { q.doing = 'rest'; q.to = (b.c + 1.5) * 16; q.toRow = b.r + 1; } } return; }
    if (q.doing === 'rest') { q.doing = 'idle'; q.t = 9; }
    if (q.doing === 'go' || (q.doing === 'work' && q.t < 14) || (q.doing === 'idle' && q.t < 5)) return;
    const p = personOf(q.who!);
    const places = g.homeThings.filter((t) => { const o = objOf(t.k); return t.k === p.wants || o.tags.includes(p.wants) || o.tags.includes('fire') || o.tags.includes('seat') || t.k === 'hearth'; });
    const night2 = q.who === 'corvin' && stallHours(g.hour) ? this.counter() : null;
    const t = night2 ?? places[Math.floor(Math.random() * places.length)];
    if (!t || q.doing === 'work' && Math.random() < 0.4) { q.doing = 'idle'; q.t = 0; return; }
    q.doing = 'go';
    q.to = (t.c + objOf(t.k).w / 2) * 16 + (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 8);
    q.toRow = t.r + objOf(t.k).h - 1;
  }
  frame(q: Walker): number {
    if (q.kind2 === 'fly') return 4 + (Math.floor(q.t * 12) % 6);
    if (q.walk) return 4 + (Math.floor(q.t * (q.pace && q.pace > 90 ? 12 : 7)) % 6);
    if (q.doing === 'work') return 10 + (Math.floor(q.t * 2.2) % 2);
    if (q.doing === 'rest') return 12;
    return Math.floor(q.t * 2.4) % 4;
  }

  // ── Speaking ───────────────────────────────────────────────────────────────
  /** Whom one would speak to from here. The one the plaque speaks of is meant from further off, before the shelf at one's elbow. */
  near(x: number, y: number, reach = 26): Walker | null { const far = reach === 26 && this.g.guide.now?.step.key === 'give' ? 60 : reach; return this.walkers.filter((q) => q.fade > 0.5 && q.doing !== 'leave' && (q.kind !== 'guest' || q.doing === 'wait' || q.doing === 'look') && (q.kind !== 'passer' || !!q.verb) && Math.abs(q.x - x) < (q.doing === 'wait' ? far : reach) && Math.abs(q.y - y) < 30).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null; }
  /** What someone has to say; true when there is more to it than words. */
  talk(q: Walker): void {
    const { g } = this;
    const { s } = g;
    q.dir = g.me.cx < q.x ? -1 : 1;
    if (q.kind === 'trader') { g.panels.trade('caravan'); return; }
    if (q.kind === 'passer') { g.events.talk(q); return; }
    if (q.kind === 'folk') {
      const p = personOf(q.who!);
      const f = folkOf(s, p.id);
      const line = p.talk[f.talk % p.talk.length]!;
      f.talk++;
      if (p.id === 'ebba') { g.heal(99); g.warm(1); }
      g.ui.say(p.name, [line], () => { if (p.id === 'jory') g.panels.trade('jory'); }, undefined);
      return;
    }
    if (q.who && q.doing === 'wait') { if (this.theirs(q.who).length) g.panels.keepsake(q); else g.ui.say('One of the lost', ['It looks past you. What it has seen is in somebody else’s hands.'], () => undefined); return; }
    const w = WANTS.find((k) => k.id === (q.buyer?.want ?? q.wish));
    g.ui.say('One of the lost', [GUESTS[(q.id * 7) % GUESTS.length]!, w ? `It would like ${w.says}.` : 'It nods.'], () => undefined);
  }
  /** A keepsake goes back to the hand it knew. */
  give(q: Walker, id: string): void {
    const { g } = this;
    const { s } = g;
    this.lift(id);
    const { back } = giveBack(s, id);
    const p = personOf(q.who!);
    q.bubble = { mood: 'hush', t: 3 };
    q.lost = back < 3;
    if (q.far !== undefined) g.company?.village.ask(q, back < 3 ? 'given' : 'whole');
    g.feel.slowmo(0.5, 0.5);
    g.sfx('soul');
    g.burst(q.x, q.y - 16, 40, ['#ffe9a8', '#ffb45e', '#a9e6ff', '#ffffff'], 50, 40);
    const lines = [p.says[back as 1 | 2 | 3]!];
    // Who sees that there is more of theirs here does not go away for a day first.
    const more = back < 3 ? this.theirs(q.who!)[0] : undefined;
    if (back === 1) lines.push(more ? 'It is a little less grey. It has seen something else.' : 'It holds the thing a while, and goes. It is a little less grey.');
    if (back === 2) lines.push(g.folk ? `It would stay, if there were a room: a bed, and ${p.likes.charAt(0).toLowerCase()}${p.likes.slice(1)}.` : 'It would stay, if there were a bed for it.');
    if (back === 3) { lines.push(p.best); for (const [k, n] of p.gift) g.drop(k, n, q.x, q.y - 20); s.hearth.fed = { ...s.hearth.fed }; }
    g.ui.say(back === 3 ? p.name : 'One of the lost', lines, () => { if (more && q.far !== undefined) g.company?.village.ask(q, 'stay', more); else if (more) { q.choice = null; q.doing = 'wait'; q.bubble = { icon: more, mood: 'hush', t: 999 }; } else this.away(q); if (back === 3) { g.ui.showTitle(p.name, 'remembers', undefined, undefined, 'triumph'); g.sfx('levelup'); } g.first(`back:${back}`); g.save(); });
  }
  /** A friend has spoken with somebody who walks in this game. */
  asked(q: Walker, what: string, more: string | null): void {
    if (what === 'away') { if (q.doing !== 'leave') this.away(q); }
    else if (what === 'stay' && more) { q.choice = null; q.doing = 'wait'; q.bubble = { icon: more, mood: 'hush', t: 999 }; }
    else if (what === 'given' || what === 'whole') { q.lost = what === 'given'; q.bubble = { mood: 'hush', t: 3 }; const { g } = this; g.burst(q.x, q.y - 16, 40, ['#ffe9a8', '#ffb45e', '#a9e6ff', '#ffffff'], 50, 40); g.sfx('soul'); }
  }
  /** Or is sold, for more than anybody else would pay. */
  sellTo(q: Walker, id: string): void {
    const { g } = this;
    const { s } = g;
    const paid = this.keepsakePrice(id);
    this.lift(id);
    s.glints += paid;
    folkOf(s, q.who!).sold++;
    credit(s, 'robbed');
    tally(s, 'sold');
    tally(s, 'earned', paid);
    g.coins(q.x, q.y - 26, paid);
    g.ui.say('One of the lost', ['It counts out everything it has. It does not ask what the thing was.'], () => { this.away(q); });
    // Sold is not lost: some other night it lies in the earth again.
    s.known = s.known.filter((k) => k !== id);
  }
  keepsakePrice(id: string): number { const { s } = this.g; return Math.round(itemOf(id).worth * (2 + s.hearth.level * 0.6)); }
  private lift(id: string): void { const { g } = this; if (take(g.s.me.bag, id, 1)) { g.count(); return; } for (const t of this.stores()) if (take(t.bag!, id, 1)) return; for (const t of g.w.things.values()) if (t.bag && objOf(t.k).shows && take(t.bag, id, 1)) { g.changedGoods(); return; } }
}
