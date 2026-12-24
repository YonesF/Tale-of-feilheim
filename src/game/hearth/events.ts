/**
 * Small things that nobody asked for (T-176): an elk that wants to be followed, a cart with a wheel off, a bell in the
 * mist. One at a time and never in a Tide's way; what they leave behind is in the world, so a save holds it.
 */
import { DAY } from './data/balance.ts';
import { HAPPEN, HAPPENINGS, LETTERS, type Happening, type HappeningId } from './data/happenings.ts';
import { itemOf } from './data/items.ts';
import { STRATA, stratumAt } from './data/lands.ts';
import { objOf } from './data/objects.ts';
import { isFeast, seasonOf } from './data/year.ts';
import { tileId, tileOf, T_AIR, T_BURIED, WILD } from './data/tiles.ts';
import { take } from './rules/bag.ts';
import { have } from './rules/craft.ts';
import { isTide } from './rules/day.ts';
import { credit, nextKeepsake } from './rules/ledger.ts';
import { roll, rollInt, tally } from './state.ts';
import type { Foe } from './foes.ts';
import type { HearthGame } from './game.ts';
import type { Walker } from './town.ts';

export interface Live { readonly h: Happening; t: number; step: number; x: number; y: number; readonly who: Walker[]; n: number; seen: boolean; foe?: Foe }
export class Events {
  live: Live | null = null;
  /** How far the sun has gone out, 0 to 1. */
  gloom = 0;
  /** Seconds of a feast's lights still to be thrown about. */
  feasted = 0;
  private wait: number = HAPPEN.first;
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }

  /** Whether it could happen here and now. */
  private may(h: Happening): boolean {
    const { g } = this;
    const { s } = g;
    const p = g.placeOf(Math.floor(g.me.cx / 16), Math.floor(g.me.foot / 16));
    const where = p.deep ? 'deep' : g.home ? 'home' : 'land';
    if (h.where !== where && !(h.where === 'land' && where === 'home')) return false;
    if (!g.opened('happen') || (h.id === 'letter' && !g.opened('letters'))) return false;
    if (s.hearth.level < h.level || s.day - (s.happened[h.id] ?? -99) < h.rest) return false;
    if (h.weather && s.weather !== h.weather) return false;
    const q = g.hour;
    const when = q >= DAY.night && q < DAY.late - 0.06 ? 'night' : q >= DAY.dusk && q < DAY.night ? 'dusk' : q > 0.04 && q < DAY.dusk - 0.06 ? 'day' : '';
    if (h.when === 'any' || h.when === when || (h.when === 'dark' && (when === 'dusk' || when === 'night'))) return h.id !== 'eclipse' || q < 0.42;
    return false;
  }
  begin(id: HappeningId): boolean {
    const h = HAPPENINGS.find((q) => q.id === id)!;
    const l: Live = { h, t: 0, step: 0, x: 0, y: 0, who: [], n: 0, seen: false };
    if (!this.set(l)) return false;
    this.live = l;
    this.g.s.happened[id] = this.g.s.day;
    this.g.note(itemish(h.icon), h.says);
    this.g.sfx(h.where === 'deep' ? 'crumble' : id === 'fogbell' ? 'toll' : 'chime');
    tally(this.g.s, 'happenings');
    return true;
  }
  step(dt: number): void {
    const { g } = this;
    const dark = this.live?.h.id === 'eclipse' && this.live.t < HAPPEN.eclipse ? 1 : 0;
    if (this.feasted > 0) { const was = this.feasted; this.feasted = was + dt > 9 ? 0 : was + dt; const h = g.hearthAt(); if (h && Math.floor(was * 3) !== Math.floor(this.feasted * 3)) { const x = h.x + (Math.random() - 0.5) * 220; g.burst(x, h.y - 60 - Math.random() * 60, 26, this.lamps, 90, 10); if (Math.random() < 0.4) g.sfx(Math.random() < 0.5 ? 'cheer' : 'chime'); } }
    this.gloom += Math.sign(dark - this.gloom) * Math.min(Math.abs(dark - this.gloom), dt / 7);
    if (this.live) { this.live.t += dt; this.run(this.live, dt); return; }
    if ((this.wait -= dt) > 0 || g.lost || g.busy || g.wild.tide || g.wild.keeper || !g.mem.lit.length || (isTide(g.s) && g.hour > 0.5)) return;
    this.wait = 14;
    const list = HAPPENINGS.filter((h) => this.may(h));
    let q = roll(g.s) * list.reduce((a, b) => a + b.weight, 0);
    const pick = list.find((h) => (q -= h.weight) <= 0);
    if (pick && this.begin(pick.id)) this.wait = HAPPEN.wait[0]! + roll(g.s) * (HAPPEN.wait[1]! - HAPPEN.wait[0]!);
  }
  /** Whoever is part of it goes their way, and it is over. */
  private over(l: Live, gone = false): void {
    for (const q of l.who) { q.kind2 = undefined; if (gone) q.fade = -1; else { q.doing = 'leave'; q.to = q.x + (q.x < this.g.me.cx ? -1 : 1) * 90; } }
    this.live = null;
  }
  /** A stretch of open ground `least` to `most` paces off, away from home if it can be. */
  private ground(least: number, most: number, dir = 0): { c: number; r: number; dir: 1 | -1 } | null {
    const { g } = this;
    const { w } = g;
    const c0 = Math.floor(g.me.cx / 16);
    const h = g.hearthAt();
    const out = h ? (g.me.cx < h.x ? -1 : 1) : 1;
    for (let k = 0; k < 24; k++) {
      const side = (dir || (roll(g.s) < 0.7 ? out : -out)) as 1 | -1;
      const c = c0 + side * rollInt(g.s, least, most);
      if (c < 10 || c > w.cols - 11) continue;
      // Where the ground is now, not where it was before somebody lived here.
      const r = g.town.floorTry(c * 16 + 8, w.top[c]! - 1, 8, 10);
      if (r === null || !w.sky(c, r) || w.wet(c, r)) continue;
      if ([-1, 1].some((x) => !w.solid(c + x, r + 1) && !w.solid(c + x, r + 2) || w.solid(c + x, r - 1))) continue;
      if (w.thing(c, r, 1)?.d || w.sites.some((z) => c >= z.c - 2 && c <= z.c + z.w + 2 && r >= z.r - 2 && r <= z.r + z.h + 2)) continue;
      return { c, r, dir: side };
    }
    return null;
  }
  private passer(l: Live, look: string, x: number, y: number, more: Partial<Walker> = {}): Walker { const q = this.g.town.passer({ look, x, y, ...more }); l.who.push(q); return q; }
  /** A chest that was not there before, on clear ground near a cell. */
  private chest(c0: number, r0: number, deeper = 0): { c: number; r: number } | null {
    const { w } = this.g;
    const land = this.g.placeOf(c0, r0);
    const tier = Math.max(0, Math.min(5, land.deep ? land.n - 8 : Math.floor((land.danger - 1) / 2)));
    for (let d = 0; d < 14; d++) for (const c of d ? [c0 - d, c0 + d] : [c0]) {
      if (c < 6 || c > w.cols - 8) continue;
      const r = (land.deep ? r0 : w.top[c]! - 1) + deeper;
      const flat = [0, 1].every((x) => w.solid(c + x, r + 1) && (deeper > 0 || !w.solid(c + x, r)) && w.clear(c + x, r, 1, 1, 1));
      if (!flat) continue;
      if (deeper) for (let x = 0; x < 2; x++) { if (w.get(c + x, r) !== T_AIR && !WILD[w.get(c + x, r)]) return null; w.set(c + x, r, T_AIR); }
      w.put(['cache-wood', 'cache-stone', 'cache-stone', 'cache-bone', 'cache-gold', 'cache-gold'][tier]!, c, r, { d: { tier: tier + 1 > 5 ? 5 : tier + (deeper ? 1 : 0), gift: 1 } });
      return { c, r };
    }
    return null;
  }

  // ── How each begins ────────────────────────────────────────────────────────
  private set(l: Live): boolean {
    const { g } = this;
    const { s, w } = g;
    const at = (q: { c: number; r: number }) => { l.x = q.c * 16 + 8; l.y = (q.r + 1) * 16; };
    switch (l.h.id) {
      case 'stag': {
        const near = this.ground(11, 17);
        const far = near && this.ground(62, 100, near.dir);
        if (!near || !far) return false;
        const q = this.passer(l, 'elk', near.c * 16 + 8, (near.r + 1) * 16, { beast: 'elk', pace: 104, pale: true, dir: near.dir });
        q.doing = 'idle';
        at(far);
        return true;
      }
      case 'procession': {
        const from = this.ground(17, 24);
        if (!from) return false;
        const looks = ['guest-tall', 'guest-shawl', 'guest-broad', 'guest-lady', 'guest-old', 'guest-tall', 'guest-child'];
        looks.forEach((look, i) => { const x = from.c * 16 + from.dir * i * 26; const q = this.passer(l, look, x, (this.g.town.floorAt(x, from.r) + 1) * 16, { lamp: true, pace: 25 }); q.doing = 'go'; q.to = from.c * 16 - from.dir * 900; q.toRow = from.r; });
        at(from);
        return true;
      }
      case 'fogbell': { const q = this.ground(34, 60); if (!q) return false; at(q); const p = this.passer(l, 'guest-old', l.x, l.y, { lamp: true, verb: 'Speak to the bell-ringer' }); p.doing = 'idle'; return true; }
      case 'cart': { const q = this.ground(20, 44); if (!q) return false; at(q); const p = this.passer(l, 'guest-broad', l.x, l.y, { cart: true, lost: false, verb: 'See what is wrong' }); p.doing = 'idle'; p.bubble = { icon: 'plank', t: 9999 }; return true; }
      case 'crows': {
        const q = this.ground(12, 20);
        if (!q) return false;
        at(q);
        for (let i = 0; i < 7; i++) { const x = l.x + (i - 3) * 13 + (i % 2) * 4; const p = this.passer(l, 'crow', x, (g.town.floorAt(x, q.r) + 1) * 16, { beast: 'crow', dir: i < 3 ? 1 : -1, lost: false, pace: 40 }); p.doing = 'idle'; }
        return true;
      }
      case 'eclipse': return !g.placeOf(Math.floor(g.me.cx / 16), Math.floor(g.me.foot / 16)).deep;
      case 'child': { const q = this.ground(22, 40); if (!q || g.mem.has(q.c, q.r)) return false; at(q); const p = this.passer(l, 'guest-child', l.x, l.y, { lamp: true, pace: 60, verb: 'Kneel down' }); p.doing = 'idle'; return true; }
      case 'letter': {
        const q = this.ground(56, 150);
        if (!q) return false;
        const c = this.chest(q.c, q.r, 5);
        if (!c) return false;
        s.pins.push({ c: c.c, r: c.r, t: 'letter' });
        g.reveal(c.c, c.r, 5);
        l.n = c.c;
        at(c);
        return true;
      }
      case 'lode': {
        const c0 = Math.floor(g.me.cx / 16);
        const r0 = Math.floor(g.me.cy / 16);
        for (let k = 0; k < 40; k++) {
          const c = c0 + rollInt(s, -15, 15);
          const r = r0 + rollInt(s, -7, 7);
          if (Math.hypot(c - c0, r - r0) < 6 || !WILD[w.get(c, r)] || r < STRATA[0]!.top) continue;
          const st = stratumAt(r) ?? STRATA[0]!;
          const best = [...st.ores].sort((a, b) => tileOf(tileId(b.tile)).need - tileOf(tileId(a.tile)).need || a.per - b.per)[0]!;
          let n = 0;
          let x = c;
          let y = r;
          for (let i = 0; i < 40 && n < 11; i++) { if (WILD[w.get(x, y)] && !w.any(x, y)) { w.set(x, y, tileId(best.tile)); n++; } x += rollInt(s, -1, 1); y += rollInt(s, -1, 1); if (Math.abs(x - c) > 3) x = c; if (Math.abs(y - r) > 3) y = r; }
          if (n < 5) continue;
          at({ c, r });
          g.feel.shake(0.45);
          g.reveal(c, r, 5);
          return true;
        }
        return false;
      }
      case 'delver': {
        for (let k = 0; k < 40; k++) { const x = g.me.cx + (k % 2 ? 1 : -1) * (150 + (k >> 1) * 9); const r = g.town.floorTry(x, Math.floor((g.me.foot - 1) / 16), 6, 8); if (r === null || w.wet(Math.floor(x / 16), r)) continue; l.x = x; l.y = (r + 1) * 16; const p = this.passer(l, 'guest-broad', x, l.y, { lost: false, lamp: true, warm: true, verb: 'Sit down a moment' }); p.doing = 'work'; return true; }
        return false;
      }
      case 'challenger': { const q = this.ground(13, 20); if (!q) return false; at(q); const p = this.passer(l, 'watchman', l.x, l.y, { beast: 'watchman', lost: false, verb: 'Return the salute', dir: q.dir === 1 ? -1 : 1 }); p.doing = 'idle'; return true; }
      case 'lodger': { const h = g.hearthAt(); const q = h && this.ground(14, 24); if (!q) return false; at(q); const p = this.passer(l, 'guest-tall', l.x, l.y, { lost: false, lamp: true, verb: 'Ask them in' }); p.doing = 'idle'; return true; }
      case 'moths': {
        const q = this.ground(14, 36);
        if (!q) return false;
        const r = q.r + 2;
        if (!w.solid(q.c, r) || !WILD[w.get(q.c, r)] || !w.solid(q.c, r + 1)) return false;
        const id = nextKeepsake(s);
        w.set(q.c, r, id ? T_BURIED : tileId('ore-gem'));
        l.n = q.c + r * w.cols;
        at(q);
        return true;
      }
      case 'singer': { const h = g.hearthThing(); if (!h) return false; const x = (h.c + (g.me.cx > (h.c + 1.5) * 16 ? 5 : -2)) * 16; const r = g.town.floorTry(x, h.r + 2, 5, 5); if (r === null) return false; l.x = x; l.y = (r + 1) * 16; const p = this.passer(l, 'guest-lady', x, l.y, { lamp: true, verb: 'Listen' }); p.doing = 'work'; p.dir = x < (h.c + 1.5) * 16 ? 1 : -1; return true; }
    }
  }

  // ── And what comes of it ───────────────────────────────────────────────────
  private run(l: Live, dt: number): void {
    const { g } = this;
    const { me, s, w } = g;
    const d = Math.hypot(me.cx - l.x, me.foot - l.y);
    const day = g.hour > 0.02 && g.hour < DAY.night;
    if (l.t > HAPPEN.lasts * (l.step ? 3 : 1) && l.h.id !== 'eclipse') { this.over(l); return; }
    switch (l.h.id) {
      case 'stag': {
        const q = l.who[0]!;
        if (q.fade < 0) { this.over(l); return; }
        const near = Math.hypot(me.cx - q.x, me.foot - q.y);
        if (near > 620) { this.over(l); return; }
        if (Math.abs(q.x - l.x) < 26) {
          const c = this.chest(Math.floor(l.x / 16), Math.floor((l.y - 1) / 16));
          g.burst(q.x, q.y - 18, 60, ['#ffffff', '#dfe6f2', '#a9e6ff'], 90, 40);
          g.sfx('relic');
          g.note('pale-hide', c ? 'It bows its head, and is only light. There is something where it stood.' : 'It bows its head, and is only light.');
          if (!c) g.drop('memory-splinter', 2, q.x, q.y - 12);
          g.first('stag');
          this.over(l, true);
          return;
        }
        if (q.doing !== 'go' && near < 150) { l.step = 1; q.doing = 'go'; q.to = q.x + Math.sign(l.x - q.x) * Math.min(Math.abs(l.x - q.x), 210); q.toRow = Math.floor((l.y - 1) / 16); } else if (q.doing === 'go' && near > 270) { q.doing = 'idle'; q.dir = me.cx < q.x ? -1 : 1; }
        return;
      }
      case 'procession': {
        const last = l.who.at(-1)!;
        if (last.fade < 0 || !g.night) { this.over(l); return; }
        l.x = last.x;
        l.y = last.y;
        const still = Math.abs(me.body.vx) < 8 && !me.swing;
        const close = Math.abs(me.cx - last.x) < 70 && Math.abs(me.foot - last.y) < 50;
        l.n = still && close ? l.n + dt : Math.max(0, l.n - dt);
        if (l.step === 0 && l.n > 0.8) { l.step = 1; last.doing = 'idle'; last.verb = 'Hold out your hand'; last.dir = me.cx < last.x ? -1 : 1; last.bubble = { mood: 'hush', t: 6 }; g.sfx('soul'); }
        return;
      }
      case 'fogbell': if (Math.floor(l.t / 6) !== Math.floor((l.t - dt) / 6) && l.step === 0) { g.sfx(d < 260 ? 'bell' : 'toll'); l.who[0]!.bubble = { icon: 'alarm-bell', t: 1.4 }; } if (s.weather !== 'mist') this.over(l); return;
      case 'cart': if (!day || g.hour > DAY.dusk) this.over(l); return;
      case 'crows': {
        if (l.step === 9) { for (const q of l.who) { q.air = (q.air ?? 0) + dt * 70; q.x += q.dir * dt * 80; q.fade -= dt * 0.7; } if (l.who.every((q) => q.fade < 0)) this.live = null; return; }
        const loud = d < 130 && (me.dash || me.swing || me.body.vy < -60);
        if (loud) { l.step = 9; for (const q of l.who) { q.dir = q.x < me.cx ? -1 : 1; q.kind2 = 'fly'; } g.sfx('caw'); if (!l.n) g.note('crow-feather', 'They have been disturbed, and take the matter elsewhere.'); return; }
        for (const q of l.who) if (q.doing === 'idle' && Math.random() < dt * 0.35) { q.doing = 'go'; q.to = l.x + (Math.random() - 0.5) * 90; q.toRow = Math.floor((q.y - 1) / 16); }
        if (d < 88 && Math.abs(me.body.vx) < 8) { l.seen = true; l.n += dt; if (l.n > 5) { l.step = 9; const id = nextGift(this.g); g.drop(id, 1, me.cx + 20, me.foot - 30); g.sfx('caw'); g.note(id, 'They have decided. One of them puts something down in front of you, and they go.'); g.first('crows'); for (const q of l.who) { q.dir = q.x < l.x ? -1 : 1; q.kind2 = 'fly'; } } } else l.n = Math.max(0, l.n - dt * 0.5);
        return;
      }
      case 'eclipse': {
        if (l.step === 0 && l.t > 8) {
          l.step = 1;
          g.sfx('gust');
          let n = 0;
          const c0 = Math.floor(me.cx / 16);
          for (let k = 0; k < 160 && n < 7; k++) { const c = c0 + rollInt(s, -42, 42); if (c < 4 || c > w.cols - 5) continue; const r = g.town.floorTry(c * 16 + 8, w.top[c]! - 1, 8, 10); if (r !== null && w.sky(c, r) && g.mem.has(c, r) && w.soil(c, r + 1) && w.get(c, r) === T_AIR && w.clear(c, r, 1, 1, 1) && !w.back(c, r)) { w.put('nightrose-wild', c, r); g.burst(c * 16 + 8, r * 16 + 10, 8, ['#c9b4ff', '#ffffff'], 26, 20); n++; } }
          for (const t of w.things.values()) if (t.k === 'crop' && g.lit(t)) t.d = { ...t.d, g: Math.min(1, Number(t.d?.g ?? 0) + HAPPEN.grows) };
          for (let k = 0; k < 2; k++) { const at = this.ground(16, 24, k ? 1 : -1); if (at) { const f = g.wild.spawn('husk', at.c * 16 + 8, (at.r + 1) * 16, true); if (f) f.awake = true; } }
          g.note('nightrose', 'Nightroses have opened. They do not know what time it is, either.');
        }
        if (l.t > HAPPEN.eclipse) { g.sfx('bell'); g.note('dawn-plume', 'And there is the sun again, as if nothing had been said.'); g.first('eclipse'); this.over(l); }
        return;
      }
      case 'child': {
        const q = l.who[0]!;
        if (q.fade < 0 || !g.night) { this.over(l); return; }
        l.x = q.x;
        l.y = q.y;
        if (l.step === 0) return;
        if (g.mem.depth(Math.floor(q.x / 16), Math.floor((q.y - 8) / 16)) >= 3) {
          g.burst(q.x, q.y - 14, 40, ['#ffe9a8', '#ffffff', '#ffb45e'], 60, 50);
          g.sfx('soul');
          g.drop('memory-splinter', 2, q.x, q.y - 18);
          const k = roll(s) < 0.4 ? nextKeepsake(s) : null;
          if (k) g.drop(k, 1, q.x + 6, q.y - 18);
          credit(s, 'given');
          tally(s, 'children');
          g.note('memory-splinter', '“I know the way from here,” it says. It lets go of your hand, and does.');
          g.first('child');
          this.over(l);
          return;
        }
        if (d > 420) { q.doing = 'idle'; return; }
        if (d > 34) { q.doing = 'go'; q.to = me.cx - me.facing * 18; q.toRow = Math.floor((me.foot - 1) / 16); } else if (q.doing === 'go') q.doing = 'idle';
        l.n += dt;
        if (l.n > 26 && !g.home) { l.n = 0; const at = this.ground(15, 22); if (at) { const f = g.wild.spawn('snuffer', at.c * 16 + 8, at.r * 16 - 20, true); if (f) f.awake = true; } }
        return;
      }
      case 'letter': if (l.step === 0 && l.t > 1.6) { l.step = 1; g.sfx('caw'); g.ui.say('A letter', [LETTERS[Math.floor(roll(s) * LETTERS.length)]!, `There is a cross on the map, ${Math.round(Math.abs(l.x - me.cx) / 16)} paces to the ${l.x < me.cx ? 'west' : 'east'}, and a little way down.`], () => undefined); g.first('letter'); this.live = null; } return;
      case 'lode': if (!l.seen && d < 70) { l.seen = true; g.first('lode'); } if (Math.random() < dt * 5) g.fx.emit(l.x + (Math.random() - 0.5) * 60, l.y - 8 + (Math.random() - 0.5) * 60, 0, -10, 0.7, '#fff2b8', 2, 0); if (l.t > 90) this.live = null; return;
      case 'challenger': {
        if (l.step !== 1) { if (!day) this.over(l); return; }
        const f = l.foe!;
        if (f.st === 'die' || f.gone || f.hp <= 0) {
          g.sfx('achievement');
          g.note('iron-sword', '“Well,” it says, quite clearly, “that is a weight off.” The armour is empty.');
          g.drop('memory-splinter', 3, f.x, f.y);
          g.drop(['iron-bar', 'silver-bar', 'ember-bar', 'gilded-bar'][Math.min(3, Math.floor(s.hearth.level / 3))]!, 6, f.x, f.y);
          g.glint(90 + s.day * 6 + s.hearth.level * 40, f.x, f.y - 10);
          credit(s, 'note');
          g.first('challenger');
          this.live = null;
        } else if (Math.abs(f.x - me.cx) > 700) this.live = null;
        return;
      }
      case 'lodger': if (g.hour > DAY.night + 0.08) this.over(l); return;
      case 'moths': {
        if (!g.night && !(g.hour > DAY.dusk)) { this.live = null; return; }
        const c = l.n % w.cols;
        const r = (l.n - c) / w.cols;
        if (w.get(c, r) === T_AIR) { g.burst(l.x, l.y - 10, 40, ['#d8ff9a', '#ffe9a8'], 70, 60); g.first('moths'); this.live = null; }
        return;
      }
      case 'singer': {
        if (d < 90 && g.night) { l.n += dt; if (Math.floor(l.n / 2) !== Math.floor((l.n - dt) / 2)) { g.sfx('chime'); l.who[0]!.bubble = { mood: 'glad', t: 1.2 }; } if (l.n > 9 && l.step === 0) { l.step = 1; s.me.extra = Math.max(s.me.extra, 0) + 1; g.count(); g.heal(3); g.note('soul-shard', 'You have heard it to the end. There is room in you for one heart more, until you next sleep.'); g.first('singer'); this.over(l); } }
        if (!g.night) this.over(l);
        return;
      }
      default:
    }
  }
  /** Somebody belonging to it is spoken to. */
  talk(q: Walker): void {
    const { g } = this;
    const { s } = g;
    const l = this.live;
    q.dir = g.me.cx < q.x ? -1 : 1;
    if (!l || !l.who.includes(q)) { g.ui.say('One of the lost', ['It nods to you, and goes on.'], () => undefined); return; }
    const say = (who: string, lines: string[], then: () => void = () => undefined) => g.ui.say(who, lines, then);
    switch (l.h.id) {
      case 'procession': {
        l.step = 2;
        const k = roll(s) < 0.45 ? nextKeepsake(s) : null;
        say('The smallest of them', ['It looks at your hand for some time, as one looks at a word in a foreign language. Then it puts something in it.'], () => { g.drop(k ?? 'memory-splinter', k ? 1 : 2, g.me.cx, g.me.cy - 20); g.glint(20 + s.day * 2, q.x, q.y - 20); g.sfx('soul'); g.first('procession'); q.verb = undefined; q.doing = 'go'; q.to = l.who[0]!.to; });
        return;
      }
      case 'fogbell': say('The bell-ringer', ['“Is that a boat?”', '“No. No, I suppose there is no water any more. I only rang so that they should know where the bank was.”', 'He gives you the bell. The mist does not know what to do without it.'], () => { l.step = 1; s.weather = 'clear'; g.drop('memory-splinter', 2, q.x, q.y - 20); g.glint(40 + s.day * 3, q.x, q.y - 24); credit(s, 'note', 0.6); g.sfx('bell'); g.first('fogbell'); this.over(l); }); return;
      case 'cart': {
        const lacks = HAPPEN.cart.filter(([id, n]) => have(g.bags(), id) < n);
        if (lacks.length) { say('The carter', [`“It wants ${HAPPEN.cart.map(([id, n]) => (n === 1 ? `a ${itemOf(id).name.toLowerCase()}` : `${n} ${itemOf(id).name.toLowerCase()}s`)).join(' and ')}, and I have eaten the spare.”`, 'He will be here until dusk, he says. He has been here until dusk for some years.']); return; }
        for (const [id, n] of HAPPEN.cart) { let need = n; for (const b of g.bags()) { if (need <= 0) break; need -= take(b, id, need); } }
        g.sfx('clang');
        g.dust(q.x, q.y, 14);
        say('The carter', ['The wheel goes on at the second try.', '“You are the one with the lamp. I shall say so, wherever I am going.” He lets you choose from the back of the cart, and then will not hear of money.'], () => { let left = 90 + s.day * 9; for (const [id, n] of g.town.wares(12)) { const each = itemOf(id).worth; const k = Math.min(n, 3, Math.floor(left / each)); if (k > 0) { g.drop(id, k, q.x, q.y - 24); left -= k * each; } if (left < 12) break; } credit(s, 'note'); tally(s, 'carts'); g.first('cart'); this.over(l); });
        return;
      }
      case 'child': if (l.step === 0) { l.step = 1; q.verb = undefined; say('Somebody small', ['“I am not lost,” it says. “I am waiting. I have been waiting very well.”', '“You may come with me until they are back,” you say, and it takes your hand.'], () => { q.doing = 'go'; q.to = g.me.cx; }); } return;
      case 'delver': say('The delver', ['“Sit. It is only nettles, but it is hot.”', `“If you are going on down, there is ${STRATA.at(-1)!.top > g.me.foot / 16 ? 'worse below, and better' : 'nothing below. I looked'}. Take these. I always pack for two.”`], () => { g.warm(1); g.heal(4); g.drop('delvers-draught', 1, q.x, q.y - 20); g.drop('rope', 5, q.x, q.y - 20); g.drop('mending-draught', 1, q.x, q.y - 20); const z = g.w.sites.filter((k) => !k.found && k.r > 100).sort((a, b) => Math.abs(a.c * 16 - q.x) - Math.abs(b.c * 16 - q.x))[0]; if (z) { z.found = true; g.reveal(z.c + z.w / 2, z.r + z.h / 2, 11); g.note('folded-map', `He has marked ${z.name} on your map.`); } g.first('delver'); this.over(l); }); return;
      case 'challenger': say('Somebody in old armour', ['It draws, and holds the blade upright before what would be its face.', '“I was told to hold this road until relieved. Would you be so kind?”'], () => { l.step = 1; const f = g.wild.spawn('watchman', q.x, q.y, true); q.fade = -1; if (!f) { this.live = null; return; } f.hp = f.max = Math.round(f.max * (0.7 + s.hearth.level * 0.22)); f.awake = true; l.foe = f; g.sfx('blade'); }); return;
      case 'lodger': {
        const taken = new Set(Object.values(s.folk).map((f) => f.bed));
        const bed = [...g.homeThings].find((t) => objOf(t.k).tags.includes('bed') && !taken.has(t.id));
        if (!bed) { say('A traveller', ['“There is no bed free? No, no. The ground is quite wide enough.”', 'They bow, and go on. If there had been one bed more, they would have stayed.'], () => this.over(l)); return; }
        say('A traveller', ['“Only the one night. I shall be gone before you are up. I always am.”'], () => { s.guest = s.day; q.verb = undefined; q.doing = 'go'; q.to = (bed.c + 1) * 16; q.toRow = bed.r + objOf(bed.k).h - 1; g.first('lodger'); this.live = null; });
        return;
      }
      case 'singer': say('One of the lost', ['It stops when you come near, and starts again when you sit down.'], () => undefined); return;
      default: say('…', ['It looks at you.']);
    }
  }
  /** Where to look, if it is not in sight. */
  get sight(): { x: number; y: number; icon: string } | null {
    const l = this.live;
    if (!l || l.h.id === 'eclipse' || l.h.id === 'letter') return null;
    const q = l.who[0];
    return l.h.id === 'stag' && q ? { x: q.x, y: q.y - 16, icon: 'pale-hide' } : { x: l.foe?.x ?? l.x, y: (l.foe?.y ?? l.y) - 12, icon: itemish(l.h.icon) };
  }
  /** Something done together today. */
  get feast(): boolean { return isFeast(this.g.s.day) && this.g.s.hearth.level >= 3 && this.g.hour > 0.3 && this.g.hour < DAY.night + 0.1; }
  get lamps(): readonly string[] { return seasonOf(this.g.s.day).feast.lamps; }
}
/** Pictures that are people's, not things', have a thing to stand for them in a note. */
const itemish = (id: string): string => (id === 'guest-child' ? 'matchbox' : id);
function nextGift(g: HearthGame): string { const { s } = g; const list = HAPPEN.crows; return roll(s) < 0.25 ? nextKeepsake(s) ?? list[3]! : list[Math.floor(roll(s) * list.length)]!; }
