/**
 * What is abroad in the Hearthwild (T-176): when creatures rise and where, everything that flies, falls or runs along the
 * ground, the keepers in their halls, the Blank Tide and the star. The creatures themselves are in foes.ts.
 */
import { MODES, TIDE } from './data/balance.ts';
import { BEASTS, FOES, keeperOf, type FoeKind, foeOf } from './data/foes.ts';
import { itemOf, type Item } from './data/items.ts';
import { MATERIALS } from './data/materials.ts';
import { objOf } from './data/objects.ts';
import { CELLS, T_AIR, tileId, tileOf, WILD } from './data/tiles.ts';
import type { Swing } from './data/balance.ts';
import { Foe, type Field, type Shot, type Zone } from './foes.ts';
import type { HearthGame } from './game.ts';
import type { Friend } from './net/friend.ts';
import { isTide, tideSize, tideWaves } from './rules/day.ts';
import { nightFor, type Night } from './data/nights.ts';
import { hurtBy, mightOf } from './rules/self.ts';
import { folkOf, roll, rollInt, tally } from './state.ts';
import type { Placed } from './world.ts';

const FALLEN: Readonly<Record<string, string>> = { smudge: 'squelch', palewing: 'chirr', carrion: 'caw', cinderhound: 'shriek' };
export class Wild {
  readonly foes: Foe[] = [];
  readonly shots: Shot[] = [];
  readonly zones: Zone[] = [];
  /** The keeper being fought. */
  keeper: Foe | null = null;
  /** The Tide: how many waves have come, and how many are still to be put down. */
  /** Which of the Long Nights this Tide is, if it has a face. */
  get face(): Night | null { return nightFor(this.g.s.seed, this.g.s.day); }
  tide: { wave: number; left: number; t: number; from: 1 | -1 } | null = null;
  star: { x: number; y: number; vx: number; vy: number; c: number } | null = null;
  hush = 0;
  private t = 2;
  private beastT = 4;
  private turretT = new Map<number, number>();
  private readonly g: HearthGame;
  readonly field: Field;
  /** Whom the creature that moves just now is after, when that is not the one who sits here (T-180). */
  private prey: Field['me'] | null = null;
  constructor(g: HearthGame) {
    this.g = g;
    const me = this;
    // Whoever is in the way of a blow: the wanderer here, and friends where they are seen.
    let mine = false;
    const struck: Friend[] = [];
    this.field = {
      get w() { return g.w; }, get t() { return g.t; }, get me() { return me.prey ?? { x: g.me.cx, y: g.me.cy, foot: g.me.foot, seen: g.veil <= 0 && !g.lost && !(g.company && (g.busy || g.abed)) }; }, get tide() { return !!me.tide; },
      shots: this.shots, zones: this.zones, get power() { return { hp: me.toughness(), hurt: 1 }; },
      hurt: (n, x, push, eats) => { let any = mine && this.harm(n, x, push, eats ?? 0); for (const f of struck) any = g.company!.creatures.strike(f, n, x, push, eats ?? 0) || any; struck.length = 0; return any; },
      touching: (x, y, w, h) => { mine = this.onMe(x, y, w, h); struck.length = 0; g.company?.creatures.touched(x, y, w, h, struck); return mine || struck.length > 0; },
      passed: (q, n, x, push) => g.company?.creatures.struck(q, n, x, push),
      sfx: (n) => g.sfx(n), burst: (x, y, n, colors, v, up) => g.burst(x, y, n, colors, v ?? 60, up ?? 20), shake: (n) => g.feel.shake(n),
      spawn: (id, x, y) => this.spawn(id, x, y, true),
      depth: (x, y) => g.mem.depth(Math.floor(x / 16), Math.floor(y / 16)),
      lamp: (x, y) => this.lampFor(x, y),
    };
  }
  /** Whether something lies over the wanderer here. */
  private onMe(x: number, y: number, w: number, h: number): boolean { const b = this.g.me.body; return x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y; }
  toughness(): number { return (this.tide ? this.face?.tough ?? 1 : 1) * MODES[this.g.s.mode].foes * (1 + Math.min(0.5, this.g.s.day * 0.008)) * (this.tide && this.g.s.whole ? TIDE.long.tough : 1); }
  spawn(id: string, x: number, y: number, now = false): Foe | null {
    if (this.foes.length > (now ? 34 : 22)) return null;
    const f = new Foe(id, x, y, { hp: this.toughness() }, this.g.s.hearth.gives === 'wake' && !this.tide && now === false && this.g.mem.depth(Math.floor(x / 16), Math.floor(y / 16)) > 0);
    this.foes.push(f);
    this.g.burst(x, y - 8, 8, f.beast ? ['#e8d8b8'] : ['#b8b4be', '#6e6a78'], 30, 20);
    return f;
  }
  /** A blow on the wanderer. True if it was felt. */
  harm(hearts: number, fromX: number, push: number, eats: number): boolean {
    const { g } = this;
    const p = g.me;
    if (p.safe > 0 || g.lost || g.busy) return false;
    const off = g.s.me.worn.offhand;
    const front = Math.sign(fromX - p.cx) === p.facing || Math.abs(fromX - p.cx) < 3;
    if (off && itemOf(off).tags.includes('shield') && front && g.hands.shield <= 0) {
      g.hands.shield = 9 - Math.min(4, itemOf(off).tier * 0.35);
      p.safe = 0.4;
      p.shove(-p.facing * 60, -30, 0.08);
      g.sfx('guard');
      g.burst(p.cx + p.facing * 8, p.cy, 10, ['#fff2c8', '#c8b88a'], 90, 20);
      tally(g.s, 'blocked');
      return true;
    }
    const n = hurtBy(g.s, hearts, g.q) * (g.hands.arm?.arms?.gift === 'guard' ? 0.88 : 1);
    if (eats) { g.s.me.ember = Math.max(0, g.s.me.ember - eats); }
    p.safe = 0.75;
    if (push) p.shove((p.cx < fromX ? -1 : 1) * 130 * push, -120 * Math.min(1.2, push), 0.2);
    p.swing = null;
    g.hurt(Math.max(0.25, Math.round(n * 4) / 4), 'blow');
    return true;
  }

  // ── Rising ─────────────────────────────────────────────────────────────────
  private lampFor(x: number, y: number): { x: number; y: number; snuff(): void } | null {
    let best: Placed | null = null;
    let d = 260;
    for (const t of this.g.w.things.values()) {
      const o = objOf(t.k);
      if (!o.light || t.d?.out || !(o.cat === 'light' || t.k === 'waylight' || t.k === 'watch-lamp')) continue;
      const q = Math.hypot(t.c * 16 + o.w * 8 - x, t.r * 16 + 8 - y);
      if (q < d) { d = q; best = t; }
    }
    if (!best) return null;
    const t = best;
    return { x: t.c * 16 + objOf(t.k).w * 8, y: t.r * 16 + 8, snuff: () => { t.d = { ...t.d, out: true }; this.g.changed(); if (t.k === 'waylight') this.g.note('waylight', 'A waylight has gone out.'); } };
  }
  /** Whether something hostile may stand up here. */
  private quietAt(c: number, r: number): boolean { for (const t of this.g.w.things.values()) if (t.k === 'ward-stone' && Math.abs(t.c - c) < 13 && Math.abs(t.r - r) < 13) return true; return false; }
  /** A place out of sight with a floor, and room for something so high. */
  private spot(high: number, lit: boolean | null, least = 0, by = { x: this.g.me.cx, foot: this.g.me.foot }): { c: number; r: number } | null {
    const { g } = this;
    const c0 = Math.floor(by.x / 16);
    const r0 = Math.floor(by.foot / 16);
    const half = Math.ceil(g.r.w / 32);
    for (let q = 0; q < 14; q++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const c = c0 + side * (half + least + 2 + Math.floor(Math.random() * 12));
      if (c < 6 || c > g.w.cols - 7) continue;
      let r = r0 - 10 + Math.floor(Math.random() * 18);
      for (let i = 0; i < 16; i++, r++) if (r > 4 && !g.w.solid(c, r) && g.w.solid(c, r + 1)) { let ok = !g.w.wet(c, r); for (let y = 1; y < high; y++) if (g.w.solid(c, r - y)) ok = false; if (ok && (lit === null || g.mem.has(c, r) === lit)) return { c, r }; }
    }
    return null;
  }
  step(dt: number): void {
    const { g } = this;
    const { s } = g;
    this.hush = Math.max(0, this.hush - dt);
    this.t -= dt;
    this.beastT -= dt;
    const c = Math.floor(g.me.cx / 16);
    const r = Math.floor(g.me.foot / 16);
    const place = g.placeOf(c, r);
    const hostile = this.foes.filter((f) => !f.beast && !f.keeper).length;
    if (this.t <= 0 && !g.lost) {
      const night = g.night;
      // Nobody comes out of the dark for a first small fire, and only a few for the second.
      const calm = s.path === 1 && !place.deep ? [0, 0, night ? 2 : 1][s.hearth.level] : undefined;
      const most = this.keeper ? 0 : calm !== undefined ? calm : place.deep ? 5 + Math.floor(place.danger / 3) : night ? 6 : 2 + Math.floor(place.danger / 3);
      this.t = (place.deep ? 5.5 : night ? 4 : 9) * (0.6 + Math.random() * 0.8) / (s.mode === 'grim' ? 1.3 : 1);
      if (hostile < most && !g.home && g.veil <= 0) this.rise(place.deep ? place.n : night && Math.random() < 0.5 ? 0 : place.n, 1.2);
      // An offering of the dead: they come up inside the light, too.
      if (s.hearth.gives === 'wake' && g.home && hostile < 4 + s.hearth.force && !place.deep && !g.power['nature:obsidian']) { const q = this.spot(3, true); if (q && !this.quietAt(q.c, q.r)) { const f = this.spawn('husk', q.c * 16 + 8, q.r * 16 + 16); if (f) f.awake = true; } }
    }
    if (this.beastT <= 0) {
      this.beastT = 7 + Math.random() * 9;
      const beasts = this.foes.filter((f) => f.beast).length;
      if (beasts < (g.home ? 5 : 2) && !place.deep && !this.tide && (s.hearth.level >= 3 || !g.home || Math.random() < 0.4)) {
        const birds = [...g.w.things.values()].some((t) => t.k === 'birdbath' && Math.abs(t.c - c) < 40);
        const list = BEASTS.filter((b) => b.at.includes(place.n) && (b.id !== 'dawnbird' || g.hour < 0.14 || birds));
        const pick = this.pick(list);
        const q = pick && this.spot(3, null);
        if (pick && q) this.spawn(pick.id, q.c * 16 + 8, q.r * 16 + 16);
      }
    }
    this.tides(dt);
    this.keepers();
    this.stars(dt);
    this.guards(dt);
    const f = this.field;
    const { company } = g;
    for (const q of this.foes) {
      if (company && q.far !== null) company.creatures.follow(q, dt);
      else {
        const far = Math.abs(q.x - g.me.cx) > g.r.w + 420 || Math.abs(q.y - g.me.cy) > g.r.h + 420;
        if (far && !q.keeper && !this.tide) { const heir = company?.creatures.heir(q); if (heir && q.st !== 'die') company!.creatures.give(q, heir); else q.gone = true; continue; }
        const shots = this.shots.length;
        const who = company?.creatures.prey(q) ?? null;
        this.prey = who && { x: who.cx, y: who.cy, foot: who.foot, seen: true };
        q.step(dt, f, g.w.forFoe);
        if (this.tide && !q.beast && !q.keeper && q.st === 'move') this.press(q, dt);
        this.prey = null;
        if (company) for (let i = shots; i < this.shots.length; i++) this.shots[i]!.to = who ? who.slot : company.slot;
      }
      // Whoever walks into you, hurts you.
      if (!q.beast && q.st !== 'die' && q.stun <= 0 && !q.hung && this.onMe(q.body.x + 2, q.body.y + 2, q.body.w - 4, q.body.h - 4) && q.awake) this.harm(q.k.hurt * 0.6, q.x, 0.8, q.k.eats ? q.k.eats * 0.5 : 0);
      if (q.gone) this.fell(q);
    }
    for (let i = this.foes.length - 1; i >= 0; i--) { const q = this.foes[i]!; if (!q.gone) continue; this.foes.splice(i, 1); company?.creatures.ended(q); if (company && q === this.keeper) { this.keeper = null; g.music(); } }
    this.fly(dt);
    this.lie(dt);
  }
  /** First light: whatever still stands about in the light that remembers is burned off it. */
  dawn(): void {
    const { g } = this;
    for (const q of this.foes) {
      if (q.beast || q.keeper || q.gone || q.st === 'die' || !g.mem.has(Math.floor(q.x / 16), Math.floor(q.y / 16))) continue;
      if (g.placeOf(Math.floor(q.x / 16), Math.floor(q.y / 16)).deep) continue;
      g.burst(q.x, q.y, 14, ['#ffe9a8', '#dfe6f2', '#8a8794'], 46, 30);
      q.gone = true;
    }
  }
  /** Whatever comes with the Tide and finds no way through is forgotten there, and remembered a little nearer. */
  private press(q: Foe, dt: number): void {
    const { g } = this;
    const { me } = this.field;
    const d = Math.hypot(q.x - me.x, q.y - me.y);
    if (d < q.best - 8 || d < 90) { q.best = d; q.bored = 0; return; }
    q.bored += dt;
    if (q.bored > 0.6 && this.force(q, dt)) return;
    if (q.bored < 4.5) return;
    const at = this.spot(Math.ceil(q.k.h / 16) + 1, true, 8, me);
    q.bored = 1.5;
    if (!at) return;
    g.burst(q.x, q.y, 10, ['#dfe6f2', '#8a8794'], 40, 20);
    q.body.x = q.px = at.c * 16 + 8 - q.body.w / 2;
    q.body.y = q.py = at.r * 16 + 16 - q.body.h - (q.flies ? 30 : 0);
    q.body.vx = q.body.vy = 0;
    q.best = Infinity;
    q.bored = 0;
    g.burst(q.x, q.y, 14, ['#dfe6f2', '#8a8794'], 40, 20);
  }
  /** Leans on the door in its way. A better door holds longer; a portcullis holds. */
  private force(q: Foe, dt: number): boolean {
    const { g } = this;
    if (q.flies && q.k.way === 'drift') return false;
    const dir = this.field.me.x < q.x ? -1 : 1;
    const c = Math.floor((q.x + dir * (q.body.w / 2 + 6)) / 16);
    const r = Math.floor((q.foot - 6) / 16);
    const t = g.w.thing(c, r, 1);
    if (!t || !objOf(t.k).tags.includes('door') || t.d?.forced || t.k === 'portcullis' || t.k === 'hatch') return false;
    const mat = objOf(t.k).mat;
    const holds = 5 + (mat ? MATERIALS[mat].tier : 1) * 2.5;
    const was = Number(t.d?.strain ?? 0);
    const now = was + dt;
    t.d = { ...t.d, strain: now };
    if (Math.floor(was * 1.4) !== Math.floor(now * 1.4)) { g.sfx('clang'); g.dust(t.c * 16 + 8, (t.r + 1) * 16, 3); g.feel.shake(0.1); }
    if (now >= holds) {
      t.d = { forced: 1, open: 1 };
      g.w.bar(t);
      g.sfx('crumble');
      g.dust(t.c * 16 + 8, (t.r + 2) * 16, 14);
      g.note(t.k, 'A door has given way. It will stand again by morning.');
      g.view.staleThing(t);
    }
    return true;
  }
  private pick(list: readonly FoeKind[]): FoeKind | null { let q = Math.random() * list.reduce((a, b) => a + b.weight, 0); return list.find((k) => (q -= k.weight) <= 0) ?? list[0] ?? null; }
  private rise(at: number, least: number): Foe | null {
    const list = FOES.filter((k) => k.at.includes(at));
    const k = this.pick(list);
    if (!k) return null;
    const { g } = this;
    if (k.way === 'drop') {
      // From a ceiling somewhere ahead.
      const c = Math.floor(g.me.cx / 16) + (Math.random() < 0.5 ? -1 : 1) * (10 + Math.floor(Math.random() * 14));
      for (let r = Math.floor(g.me.foot / 16) - 1; r > Math.floor(g.me.foot / 16) - 12; r--) if (g.w.solid(c, r - 1) && !g.w.solid(c, r) && !g.w.solid(c, r + 1) && !g.mem.has(c, r)) { const f = this.spawn(k.id, c * 16 + 8, r * 16 + k.h); return f; }
      return null;
    }
    const q = this.spot(Math.ceil(k.h / 16) + 1, false, least);
    if (!q || this.quietAt(q.c, q.r)) return null;
    return this.spawn(k.id, q.c * 16 + 8, q.r * 16 + 16 - (k.way === 'fly' || k.way === 'drift' ? 30 : 0));
  }
  /** What one leaves behind. */
  private fell(q: Foe): void {
    const { g } = this;
    const { s } = g;
    if (q.far !== null) { if (q.felled) { this.leaves(q); if (q.keeper) this.rests(q); } return; }
    if (q.hp > 0 && q.k.way !== 'burst') return;
    q.felled = true;
    const lucky = g.q.luck;
    this.leaves(q);
    if (q.k.glints[1]) g.glint(Math.round(rollInt(s, q.k.glints[0], q.k.glints[1]) * (1 + lucky)), q.x, q.y);
    g.sfx((FALLEN[q.k.id] ?? 'ash') as 'ash');
    tally(s, q.beast ? 'hunted' : 'slain');
    tally(s, `slain:${q.k.id}`);
    if (!q.beast) g.first('slay');
    if (this.tide && !q.beast) { this.tide.left--; }
    if (q.keeper) this.keeperFell(q);
  }
  /** Things of its own for whoever was there: among friends everybody finds theirs, and nobody has to be quicker. */
  private leaves(q: Foe): void {
    const { g } = this;
    if (g.company && Math.hypot(q.x - g.me.cx, q.y - g.me.cy) > 640) return;
    const bone = g.s.me.worn.weapon ? itemOf(g.s.me.worn.weapon).mat === 'bone' : false;
    for (const [id, a, b, p] of q.k.drops) if (roll(g.s) < p + g.q.luck * 0.4 + (bone && !q.beast ? 0.12 : 0)) g.drop(id, rollInt(g.s, a, b), q.x, q.y);
  }
  /** A friend's game says that it has fallen, and by whose hand. */
  fallen(q: Foe, mine: boolean): void { if (q.st === 'die') return; q.felled = true; q.fall1(this.field); if (mine && q.mark) this.reaped(q, q.mark.gift, q.mark.base); }

  // ── The keepers ────────────────────────────────────────────────────────────
  wake(seal: Placed): void {
    const id = String(seal.d?.keeper ?? '');
    const { g } = this;
    if (this.keeper || !id) return;
    const site = g.w.sites.find((z) => z.kind === 'arena' && seal.c >= z.c && seal.c < z.c + z.w && seal.r >= z.r && seal.r < z.r + z.h);
    const x = seal.c * 16 + 24;
    const y = seal.r * 16 + 32;
    // It takes more to put down what several fight.
    const f = new Foe(id, x, y, { hp: this.toughness() * (1 + 0.55 * ((g.company?.crowd(x, y, 700) ?? 1) - 1)) });
    f.awake = true;
    f.home = { x: ((site?.c ?? seal.c - 12) + 1) * 16, y, w: ((site?.w ?? 26) - 2) * 16 };
    this.foes.push(f);
    this.risen(f);
  }
  /** The keeper stands there, whoever has woken it. */
  risen(f: Foe): void {
    const { g } = this;
    if (this.keeper) return;
    const k = keeperOf(f.k.id);
    this.keeper = f;
    g.feel.shake(0.8);
    g.sfx('roar');
    g.burst(f.x, f.foot - 16, 50, [k.glow, '#ffffff', '#6e6a78'], 120, 60);
    g.ui.showTitle(k.name, k.calls);
    g.music();
  }
  /** Whether somebody still stands up to it. */
  private faced(k: Foe, x: number, y: number, lost: boolean): boolean { return !lost && !!k.home && Math.abs(x - (k.home.x + k.home.w / 2)) <= k.home.w / 2 + 260 && Math.abs(y - k.home.y) <= 340; }
  private keepers(): void {
    const { g } = this;
    const k = this.keeper;
    if (!k) return;
    // Walk far enough away and it goes back to sleep, whole.
    if (k.far === null && k.st !== 'die' && !this.faced(k, g.me.cx, g.me.cy, g.lost)) {
      const heir = g.company?.friendly.find((f) => this.faced(k, f.cx, f.cy, f.lost));
      if (heir) g.company!.creatures.give(k, heir);
      else { k.gone = true; k.hp = 1; this.keeper = null; this.settles(k); }
    }
    if (this.zones.some((z) => z.kind === 'hush')) { this.hush = 3.2; for (let i = this.zones.length - 1; i >= 0; i--) if (this.zones[i]!.kind === 'hush') this.zones.splice(i, 1); }
  }
  settles(k: Foe): void { const { g } = this; this.zones.length = 0; g.note(k.k.drops[0]![0], `${k.k.name} settles again.`); g.music(); }
  /** What everybody sees who was there. */
  private rests(q: Foe): void {
    const { g } = this;
    const k = keeperOf(q.k.id);
    if (this.keeper === q) this.keeper = null;
    this.zones.length = 0;
    g.feel.slowmo(0.7, 0.4);
    g.sfx('levelup');
    g.ui.showTitle(`${k.name} rests`, k.falls, undefined, undefined, 'triumph');
    g.music();
  }
  private keeperFell(q: Foe): void {
    const { g } = this;
    const { s } = g;
    const k = keeperOf(q.k.id);
    if (!s.keepers.includes(k.id)) s.keepers.push(k.id);
    tally(s, 'keepers');
    this.rests(q);
    // Its seal goes dark, and may be woken again by anybody who wants to.
    g.first(`keeper:${k.id}`);
    g.save();
  }

  // ── The Blank Tide ─────────────────────────────────────────────────────────
  private tides(dt: number): void {
    const { g } = this;
    const { s } = g;
    // Among friends the night is the host's: the others hear of it (tideCame, spoils).
    if (!g.leads) return;
    if (!isTide(s) || !g.mem.lit.length) { if (this.tide) { this.tide = null; g.music(); } return; }
    if (!this.tide) {
      if (g.hour < 0.7 || g.hour > 0.9 || s.told.includes(`tide:${s.day}`)) return;
      s.told.push(`tide:${s.day}`);
      this.tide = { wave: 0, left: 0, t: 6, from: Math.random() < 0.5 ? 1 : -1 };
      this.comes();
      return;
    }
    const q = this.tide;
    q.t -= dt;
    if (q.t > 0) return;
    const waves = tideWaves(s);
    if (q.wave < waves) {
      const alive = this.foes.filter((f) => !f.beast && !f.keeper).length;
      if (alive > 3 && q.t > -40) return;
      q.wave++;
      q.t = 9;
      q.from = -q.from as 1 | -1;
      const weak = 1 - Math.min(0.6, (g.power.watch ?? 0) + (g.power['nature:stone'] ? 0.25 : 0));
      this.wave(Math.round(tideSize(s, q.wave, weak) * (1 + 0.35 * (g.company?.friendly.length ?? 0))), q.from);
      this.rolls(q.wave, q.from);
      return;
    }
    if (this.foes.filter((f) => !f.beast && !f.keeper).length <= 0 || g.hour > 0.95) {
      const won = g.hour <= 0.95;
      const { face } = this;
      const fresh = won && !!face && !s.nights.includes(face.id);
      this.tide = null;
      s.tide.beaten++;
      s.tide.next = s.day + rollInt(s, TIDE.every[0]!, TIDE.every[1]!) - (s.mode === 'grim' ? 1 : 0);
      if (won) {
        const h = g.hearthAt();
        if (h) g.glint((30 + s.day * 8) * (s.whole ? TIDE.long.pay : 1), h.x, h.y - 20);
        g.first('tide');
        if (fresh) { s.nights.push(face!.id); tally(s, 'nights'); }
        this.spoils(fresh);
      }
      g.company?.turned(won, fresh);
      g.music();
      g.save();
    }
  }
  /** It has come: said to everybody who is here. */
  private comes(): void {
    const { g } = this;
    const { s } = g;
    const { face } = this;
    if (face) g.ui.showTitle(face.name, face.says, s.whole ? 'The Long Night' : 'The Blank Tide', undefined, 'fall'); else if (s.whole) g.ui.showTitle('The Long Night', 'It has come to see what it lost.', undefined, undefined, 'fall'); else g.ui.showTitle('The Blank Tide', 'It has noticed that you remember.', undefined, undefined, 'fall');
    g.sfx('deepBell');
    g.music();
  }
  private rolls(wave: number, from: 1 | -1): void { this.g.note('soul-shard', wave === tideWaves(this.g.s) ? 'The last wave.' : `Wave ${wave}, from the ${from > 0 ? 'east' : 'west'}.`); this.g.sfx('bell'); }
  /** What the night leaves by the fire, for each who stood it out. */
  spoils(fresh: boolean): void {
    const { g } = this;
    const { s } = g;
    const { face } = this;
    const h = g.hearthAt();
    const pay = s.whole ? TIDE.long.pay : 1;
    g.ui.showTitle(s.whole ? 'The night ends' : 'The Tide turns', s.whole ? `${s.land || s.name} still has its name.` : 'Nothing was forgotten tonight.', undefined, undefined, 'triumph');
    g.sfx('levelup');
    if (h) { g.drop('memory-splinter', (2 + Math.min(6, s.tide.beaten)) * pay, h.x, h.y - 20); if (s.tide.beaten === 1 || s.whole) g.drop('heartglass', 1, h.x, h.y - 20); }
    if (fresh && face) { if (h) g.drop(face.gives, 1, h.x, h.y - 24); g.note(face.gives, `${face.name} is over, and you are still here. There is a banner in it.`); }
  }
  /** Guest: how the night stands with the host. */
  tideCame(q: { wave: number; left: number; from: 1 | -1 } | null): void {
    const was = this.tide;
    this.tide = q && { ...q, t: 0 };
    if (q && !was) this.comes(); else if (q && was && q.wave > was.wave) this.rolls(q.wave, q.from);
    if (!q && was) this.g.music();
  }
  /** The fire throws back what stands around it. In the first Tide of a new world it burns it away, or whoever has no weapon yet would fall and fall. */
  flare(x: number): void {
    const { g } = this;
    const first = !!g.s.path && !g.s.tide.beaten;
    this.flash(x, first);
    g.company?.tell('flare', [Math.round(x), first ? 1 : 0]);
  }
  /** What it does to the creatures of this game. */
  flash(x: number, first: boolean): void {
    const { g } = this;
    for (const f of this.foes) {
      if (f.far !== null || f.beast || f.keeper || f.st === 'die' || Math.abs(f.x - x) > (first ? 420 : 150)) continue;
      if (first) { f.gone = true; if (this.tide) this.tide.left--; g.burst(f.x, f.y - 8, 14, ['#ffe9a8', '#ffb45e'], 60, 50); }
      else { f.stun = 2.4; f.body.vx = Math.sign(f.x - x || 1) * 190; f.body.vy = -80; }
    }
  }
  private wave(n: number, from: 1 | -1): void {
    const { g } = this;
    const h = g.mem.lit.find((l) => l.hearth) ?? g.mem.lit[0]!;
    const face = this.face;
    if (face) n = Math.max(2, Math.round(n * face.many));
    const list = face ? face.mix.map((id) => foeOf(id)) : FOES.filter((k) => k.at.includes(20) || (g.s.day > 14 && k.at.includes(2)) || (g.s.day > 24 && k.id === 'shardling'));
    for (let i = 0; i < n; i++) {
      const k = this.pick(list)!;
      const c = Math.max(8, Math.min(g.w.cols - 9, Math.round(h.c + from * (g.mem.reachOf(h) * 0.6 + 10 + i * 1.6))));
      let r = Math.max(6, (g.w.top[c] ?? 100) - 6);
      while (r < g.w.rows - 8 && !g.w.solid(c, r + 1)) r++;
      while (r > 5 && g.w.solid(c, r)) r--;
      const f = new Foe(k.id, c * 16 + 8, r * 16 + 16 - (k.way === 'fly' ? 40 : 0), { hp: this.toughness() }, true);
      f.awake = true;
      f.life = 31;
      this.foes.push(f);
    }
    this.tide!.left += n;
  }

  // ── The star ───────────────────────────────────────────────────────────────
  private stars(dt: number): void {
    const { g } = this;
    const { s } = g;
    if (g.leads && s.star.day === s.day && g.hour > 0.74 && !s.told.includes(`star:${s.day}`)) {
      s.told.push(`star:${s.day}`);
      this.starFalls(Math.max(30, Math.min(g.w.cols - 31, s.star.c)));
      g.company?.tell('star', this.star!.c);
    }
    const q = this.star;
    if (!q) return;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    g.fx.emit(q.x, q.y, -40 + Math.random() * 20, -30, 0.8, Math.random() < 0.5 ? '#ffe9a8' : '#bfe0ff', 2, 0);
    if (q.y < g.w.top[q.c]! * 16 - 8) return;
    this.star = null;
    const top = g.w.top[q.c]!;
    let r = top - 8;
    while (r < g.w.rows - 8 && !g.w.solid(q.c, r)) r++;
    const ore = tileId('ore-star');
    // Where it strikes, the ground is the host's to break.
    if (g.leads) for (let y = -2; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y * 1.2);
      const c = q.c + x;
      const at = r + y;
      const n = g.w.get(c, at);
      if (!WILD[n] || g.w.thing(c, at - 1, 1)?.bag) continue;
      if (d < 2.6) { const t = g.w.any(c, at - 1); if (t && objOf(t.k).cat !== 'wild') continue; g.w.set(c, at, T_AIR); g.hands.settle(c, at); } else if (d < 4.2 && roll(s) < 0.75) g.w.set(c, at, ore);
    }
    const near = Math.abs(q.c * 16 - g.me.cx);
    g.feel.shake(near < 600 ? 1 : 0.4);
    g.sfx('slam');
    g.burst(q.c * 16 + 8, r * 16, 60, ['#ffe9a8', '#bfe0ff', '#ffffff'], 200, 120);
    if (g.leads) { s.pins = s.pins.filter((p) => p.t !== 'star'); s.pins.push({ c: q.c, r, t: 'star' }); tally(s, 'stars'); }
    g.note('star-raw', near < 400 ? 'It fell close by.' : `It fell ${q.c * 16 > g.me.cx ? 'east' : 'west'} of here. The map has it.`);
  }
  starFalls(c: number): void { const { g } = this; this.star = { c, x: c * 16 - 700, y: (g.w.top[c]! - 48) * 16, vx: 700 / 2.2, vy: (46 * 16) / 2.2 }; g.sfx('chime'); g.note('star-raw', 'A star is falling.'); }

  // ── What stands guard ──────────────────────────────────────────────────────
  private guards(dt: number): void {
    const { g } = this;
    // A friend's creature is seen to by their own game.
    const hostile = this.foes.filter((f) => !f.beast && f.st !== 'die' && f.far === null);
    if (!hostile.length) return;
    for (const t of g.guards) {
      if (!g.w.things.has(t.id)) continue;
      const x = t.c * 16 + objOf(t.k).w * 8;
      const y = t.r * 16 + 8;
      const cool = (this.turretT.get(t.id) ?? 0) - dt;
      this.turretT.set(t.id, cool);
      if (t.k === 'spike-row') { if (cool <= 0) for (const f of hostile) if (!f.flies && f.x > x - 18 && f.x < x + 18 && Math.abs(f.foot - (t.r * 16 + 16)) < 9) { f.damage(9 + g.s.hearth.level * 2, x, 0.4, this.field); this.turretT.set(t.id, 0.5); g.sfx('spikes'); break; } } else if (t.k === 'watch-lamp') {
        if (t.d?.out || cool > 0) continue;
        const reach = 9 * 16 * (g.power['nature:iron'] ? 1.35 : 1);
        for (const f of hostile) if (Math.hypot(f.x - x, f.y - y) < reach) { f.damage(3 + g.s.hearth.level, x, 0, this.field); f.slow = 0.6; g.burst(f.x, f.y, 2, ['#e8f0ff', '#b8d0ff'], 24, 20); }
        this.turretT.set(t.id, 0.5);
      } else if (t.k === 'bell-bow') {
        if (cool > 0) continue;
        const f = hostile.filter((q) => Math.hypot(q.x - x, q.y - y) < 14 * 16 && !q.hung).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
        const b = t.bag?.[0];
        if (!f || !b) { this.turretT.set(t.id, 0.3); continue; }
        const tier = itemOf(b.id).tier;
        if (--b.n <= 0) t.bag![0] = null;
        const a = Math.atan2(f.y - y, f.x - x);
        t.flip = f.x < x;
        this.shots.push({ x, y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, g: 60, turn: 0, hurt: 10 + tier * 5, kind: 'bolt', life: 1.4, mine: true, r: 4, pierce: 1, hit: new Set(), color: '#e8dcc0' });
        g.sfx('bow');
        this.turretT.set(t.id, 1.1);
      } else if (t.k === 'alarm-bell' && cool <= 0 && hostile.some((f) => Math.hypot(f.x - x, f.y - y) < 30 * 16 && g.mem.depth(Math.floor(f.x / 16), Math.floor(f.y / 16)) > 2)) { g.sfx('toll'); this.turretT.set(t.id, 14); g.note('alarm-bell', 'The alarm bell.'); }
    }
  }

  // ── Blows given ────────────────────────────────────────────────────────────
  /** A blade against everything in its box. */
  meet(box: { x: number; y: number; w: number; h: number }, it: Item | null, k: Swing | { might: number; push: number; crowd?: boolean }, gift: string, hit: Set<number>): void {
    const { g } = this;
    const list = this.foes.filter((f) => f.st !== 'die' && !hit.has(f.id) && box.x < f.body.x + f.body.w && box.x + box.w > f.body.x && box.y < f.foot && box.y + box.h > f.body.y).sort((a, b) => Math.abs(a.x - g.me.cx) - Math.abs(b.x - g.me.cx));
    for (const f of list) {
      if (!k.crowd && gift !== 'pierce' && hit.size >= 1) return;
      hit.add(f.id);
      this.blow(f, mightOf(it, g.q) * k.might, g.me.cx, k.push, it, gift, true);
    }
  }
  /** One blow landing on one creature: what the hand, the metal and the night add to it. */
  blow(f: Foe, base: number, fromX: number, push: number, it: Item | null, gift: string, blade: boolean): void {
    const { g } = this;
    const kind = it?.arms?.kind;
    const mat = it?.mat;
    let n = base * (0.92 + Math.random() * 0.16);
    const behind = Math.sign(g.me.cx - f.x) !== f.dir;
    let great = Math.random() < g.q.crit + (mat === 'obsidian' ? 0.2 : 0);
    if (f.open) n *= 1.4;
    if (blade && kind === 'dagger' && behind) { n *= gift === 'behind' ? 3 : 2; great = true; }
    if (blade && this.g.hands.combo === 0) n *= 1.15;
    if (great) n *= 2;
    if (!f.beast) { if (mat === 'silver') n *= 1.5; }
    if (gift === 'moon' && g.night) n *= 1.33;
    if (f.k.guard && !behind && f.st !== 'rest' && kind !== 'mace' && kind !== 'warhammer' && gift !== 'pierce') { n *= 1 - f.k.guard; if (blade) g.sfx('clang'); g.burst(f.x + f.dir * f.body.w * 0.5, f.y, 4, ['#fff2c8'], 60, 20); }
    const dead = f.damage(n, fromX, push, this.field);
    g.hitAt(f.x, f.body.y, Math.round(n), great);
    if (blade) { g.sfx(kind === 'mace' || kind === 'warhammer' ? 'thud' : 'hit'); g.feel.stop(great || dead ? 0.07 : 0.035); if (great || f.keeper) g.feel.shake(0.14); g.burst(f.x, f.y, great ? 12 : 6, ['#ffffff', f.k.glow || '#ffd9a0', '#b8b4be'], 110, 30); }
    const leech = g.q.leech + (gift === 'leech' ? 0.05 : 0) + (mat === 'crimson' ? 0.03 : 0) + (kind === 'scythe' ? 0.015 : 0);
    if (leech) g.heal((n * leech) / 10, true);
    if ((mat === 'ember' || gift === 'burn') && !f.keeper) f.burn = Math.max(f.burn, 3); else if (mat === 'ember' || gift === 'burn') f.burn = Math.max(f.burn, 2);
    if (kind === 'warhammer' && !f.keeper) f.stun = Math.max(f.stun, 0.7);
    if (gift === 'stun' && Math.random() < 0.34) { f.stun = Math.max(f.stun, f.keeper ? 0.25 : 1); g.sfx('chime'); }
    if (mat === 'basalt' && !f.keeper && Math.random() < 0.2) f.stun = Math.max(f.stun, 0.6);
    if (gift === 'root') f.slow = Math.max(f.slow, 2.5);
    if (gift === 'gate') this.foes.filter((q) => q !== f && q.st !== 'die' && !q.beast && Math.hypot(q.x - f.x, q.y - f.y) < 150).slice(0, 2).forEach((q) => { q.damage(n * 0.6, f.x, 0.5, this.field); g.hitAt(q.x, q.body.y, Math.round(n * 0.6), false); g.burst(q.x, q.y, 10, ['#c9b4ff', '#ffffff'], 70, 30); });
    if (f.far !== null) f.mark = { gift, base };
    if (dead) this.reaped(f, gift, base);
  }
  /** What some arms do when their blow was the last. */
  private reaped(f: Foe, gift: string, base: number): void {
    const { g } = this;
    if (gift === 'reap') { g.s.me.ember = Math.min(g.q.most, g.s.me.ember + 7); g.heal(0.25, true); }
    if (gift === 'wake') this.shots.push({ x: f.x, y: f.y, vx: 0, vy: -80, g: 0, turn: 5, hurt: base * 0.9, kind: 'ghost', life: 4, mine: true, r: 7, pierce: 2, hit: new Set([f.id]), color: '#b8f0d8' });
  }
  /** The ground running out from a blow. */
  ring(x: number, foot: number, hurt: number, color: string): void { for (const d of [-1, 1]) this.zones.push({ x: x + d * 14 - 8, y: foot - 20, w: 16, h: 20, warn: 0, live: 0.55, t: 0, hurt, kind: 'quake', vx: d * 210, hit: false, mine: true, color }); }

  // ── What flies ─────────────────────────────────────────────────────────────
  private fly(dt: number): void {
    const { g } = this;
    const { w } = g;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const q = this.shots[i]!;
      q.life -= dt;
      if (q.turn) {
        // Finds its own way, a little at a time.
        let tx = g.me.cx;
        let ty = g.me.cy;
        let ok = !q.mine && g.veil <= 0;
        // After a friend it goes where that friend is.
        if (ok && q.to !== undefined && q.to !== g.company?.slot) { const f = g.company?.friends.get(q.to); if (f?.here) { tx = f.cx; ty = f.cy; } else ok = false; }
        if (q.mine) { const f = this.foes.filter((k) => k.st !== 'die' && !k.beast && !q.hit.has(k.id)).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0]; if (f && Math.hypot(f.x - q.x, f.y - q.y) < 200) { tx = f.x; ty = f.y; ok = true; } }
        if (ok) { const v = Math.max(110, Math.hypot(q.vx, q.vy)); const a = Math.atan2(q.vy, q.vx); let d = Math.atan2(ty - q.y, tx - q.x) - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; const b = a + Math.max(-q.turn * dt, Math.min(q.turn * dt, d)); q.vx = Math.cos(b) * v; q.vy = Math.sin(b) * v; }
      }
      q.vy += q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      const c = Math.floor(q.x / 16);
      const r = Math.floor(q.y / 16);
      let end = q.life <= 0;
      if (CELLS[w.get(c, r)] === 1 && !(q.kind === 'ghost' || q.kind === 'crow' || q.kind === 'crescent' || q.kind === 'mask' || q.kind === 'mote')) {
        if (q.kind === 'charge') { q.x -= q.vx * dt; q.y -= q.vy * dt; q.vx *= -0.3; q.vy *= -0.35; if (Math.abs(q.vy) < 30) { q.vy = 0; q.g = 0; q.vx = 0; } } else end = true;
      }
      if (!end && q.kind !== 'charge') {
        if (q.mine && q.far) {
          // A friend's shot is only looked at; what it does, their game does.
          for (const f of this.foes) if (f.st !== 'die' && !f.beast && q.pierce <= 0 && q.x > f.body.x - q.r && q.x < f.body.x + f.body.w + q.r && q.y > f.body.y - q.r && q.y < f.foot + q.r) { end = true; break; }
        } else if (q.mine) {
          for (const f of this.foes) {
            if (f.st === 'die' || q.hit.has(f.id) || f.beast && q.kind !== 'arrow' && q.kind !== 'bolt' && q.kind !== 'spark' && q.kind !== 'orb') continue;
            if (q.x > f.body.x - q.r && q.x < f.body.x + f.body.w + q.r && q.y > f.body.y - q.r && q.y < f.foot + q.r) {
              q.hit.add(f.id);
              if (q.hurt) this.blow(f, q.hurt, q.x - q.vx, 0.5, null, q.gift ?? '', false);
              g.sfx('hit');
              if (q.pierce-- <= 0) { end = true; break; }
            }
          }
        } else if (this.onMe(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2) ? this.harm(q.hurt, q.x - q.vx, 0.7, q.eats ?? 0) : g.company?.creatures.meets(q.x - q.r, q.y - q.r, q.r * 2, q.r * 2)) end = true;
      }
      if (q.color && Math.random() < 0.35) g.fx.emit(q.x, q.y, -q.vx * 0.05, -q.vy * 0.05, 0.3, q.color, 1, 0);
      if (end) { this.shots.splice(i, 1); this.burstShot(q, c, r); }
    }
  }
  private burstShot(q: Shot, c: number, r: number): void {
    const { g } = this;
    const { w } = g;
    if (q.kind === 'charge') { this.blast(q.x, q.y, q.far); return; }
    if (q.kind === 'fire-flask' || q.kind === 'frost-flask') {
      const fire = q.kind === 'fire-flask';
      g.sfx(fire ? 'flare' : 'break');
      g.burst(q.x, q.y, 34, fire ? ['#ffd070', '#ff8a34', '#c4481c'] : ['#e8f8ff', '#a9e6ff', '#6ab0d8'], 120, 50);
      if (!q.far) for (const f of this.foes) if (f.st !== 'die' && Math.hypot(f.x - q.x, f.y - q.y) < 56) { f.damage(fire ? 22 + g.s.bells.length * 6 : 8, q.x, 0.8, this.field); if (fire) f.burn = 5; else { f.stun = f.keeper ? 0.6 : 3; f.slow = 6; } }
      return;
    }
    if (q.kind === 'orb') {
      g.sfx('kindle');
      g.burst(q.x, q.y, 18, [q.color, '#ffffff'], 90, 30);
      if (q.far) return;
      for (const f of this.foes) if (f.st !== 'die' && !q.hit.has(f.id) && Math.hypot(f.x - q.x, f.y - q.y) < 36) this.blow(f, q.hurt * 0.7, q.x, 0.5, null, q.gift ?? '', false);
      if (q.gift === 'vein') for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const n = w.get(c + x, r + y); if (n >= 32 && n <= 45 && tileOf(n).need <= 7) g.hands.breakTile(c + x, r + y, null); }
      return;
    }
    if (q.mine && !q.far && q.kind === 'arrow' && !q.hit.size && roll(g.s) < 0.5) { const id = g.s.me.bag.find((b) => b && itemOf(b.id).kind === 'ammo')?.id; if (id) g.drop(id, 1, q.x - q.vx * 0.02, q.y - q.vy * 0.02); }
    g.burst(q.x, q.y, 5, [q.color || '#ffffff'], 50, 10);
  }
  /** A charge going off: rock, foes and whoever stood too near. A friend's breaks rock and foes in their own game. */
  blast(x: number, y: number, far = false): void {
    const { g } = this;
    const { w } = g;
    g.feel.shake(0.9);
    g.sfx('slam');
    g.burst(x, y, 70, ['#ffe9a8', '#ff8a34', '#5a3428', '#8a8088'], 220, 90);
    if (Math.hypot(g.me.cx - x, g.me.cy - y) < 52) this.harm(2, x, 1.8, 0);
    if (far) return;
    const c0 = Math.floor(x / 16);
    const r0 = Math.floor(y / 16);
    for (let r = -3; r <= 3; r++) for (let c = -3; c <= 3; c++) {
      if (Math.hypot(c, r) > 3.3) continue;
      const n = w.get(c0 + c, r0 + r);
      const above = w.thing(c0 + c, r0 + r - 1, 1);
      if (n && WILD[n] && tileOf(n).need <= 7 && !(above && (above.bag || objOf(above.k).cat !== 'wild' || objOf(above.k).tags.length))) g.hands.breakTile(c0 + c, r0 + r, null);
      const t = w.thing(c0 + c, r0 + r, 1);
      if (t && objOf(t.k).wild && !objOf(t.k).tags.length) g.hands.gather(t, 1);
    }
    for (const f of this.foes) if (f.st !== 'die' && Math.hypot(f.x - x, f.y - y) < 66) f.damage(70, x, 2, this.field);
    tally(g.s, 'blasts');
  }
  private lie(dt: number): void {
    const { g } = this;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i]!;
      z.t += dt;
      const live = z.t > z.warn;
      if (live && z.vx) z.x += z.vx * dt;
      if (z.t > z.warn + z.live) { this.zones.splice(i, 1); continue; }
      if (!live) continue;
      if (z.t - dt <= z.warn && z.warn > 0) { g.sfx(z.kind === 'root' ? 'spikes' : z.kind === 'coal' ? 'flare' : 'gust'); g.burst(z.x + z.w / 2, z.y + z.h, 10, [z.color, '#8a8088'], 70, 60); }
      if (z.mine) { if (!z.far) for (const f of this.foes) if (f.st !== 'die' && !f.beast && z.x < f.body.x + f.body.w && z.x + z.w > f.body.x && z.y < f.foot && z.y + z.h > f.body.y && f.flash <= 0) f.damage(z.hurt, z.x - z.vx, 0.8, this.field); } else if (!z.hit && this.onMe(z.x, z.y, z.w, z.h) && this.harm(z.hurt, z.x + z.w / 2 - z.vx, 1, 0)) z.hit = z.vx === 0;
      if (z.vx && Math.random() < 0.6) g.fx.emit(z.x + z.w / 2, z.y + z.h - 2, 0, -30, 0.35, z.color, 1, 1);
    }
  }
  /** A soldier of the old order, if he lives here, does his share. */
  watchman(x: number, y: number): Foe | null {
    if (!folkOf(this.g.s, 'garrick').home) return null;
    return this.foes.filter((f) => !f.beast && f.st !== 'die' && Math.hypot(f.x - x, f.y - y) < 150).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] ?? null;
  }
  hurtFoe(f: Foe, n: number, x: number): void { f.damage(n, x, 1, this.field); this.g.hitAt(f.x, f.body.y, Math.round(n), false); this.g.sfx('hit'); }
}
