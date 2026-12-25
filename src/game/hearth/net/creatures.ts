/**
 * The creatures of a shared world (T-180). Each game raises and moves its own, near whoever plays it, so that what comes at
 * one never waits for a wire; the others see it where that game says it is. A blow on a friend's creature goes to the game
 * that moves it, and a creature's blow on a friend goes to theirs, which has the last word: whoever has leapt aside on
 * their own screen is not hit. When its game goes too far away or leaves, somebody nearer takes it over.
 */
import { FOES, BEASTS, KEEPERS } from '../data/foes.ts';
import { Foe, type Shot, type State, type Zone } from '../foes.ts';
import { num, obj } from '../save.ts';
import type { HearthGame } from '../game.ts';
import type { Company } from './company.ts';
import type { Friend } from './friend.ts';
import { Track } from './track.ts';

/** Seconds between two tellings of where one's own are, and how far from a friend they are worth telling of. */
const EVERY = 1 / 13;
const SEES = 860;
/** So long, in seconds, one is shown after nothing more was heard of it. */
const FADES = 1.5;
const STATES: readonly State[] = ['idle', 'move', 'tell', 'act', 'rest', 'hurt', 'die'];
const KNOWN = new Set([...FOES, ...BEASTS, ...KEEPERS].map((k) => k.id));
const LEFT = 1, AWAKE = 2, HUNG = 4, FLASH = 8, SLOW = 16, STUN = 32;
const half = (n: number): number => Math.round(n * 2) / 2;

export class Creatures {
  private readonly c: Company;
  private readonly g: HearthGame;
  /** Names of one's own begin here: no two games ever give the same one. */
  private readonly base: number;
  private t = 0;
  /** Blows on friends' creatures since the last step. */
  private readonly blows = new Map<Foe, { n: number; x: number; push: number }>();
  /** Friends' creatures that are no more, so that a late word does not raise them again. */
  private readonly buried = new Map<number, number>();
  private tide = '';
  /** The box a blow fell on last, for whoever was in it. */
  private box: [number, number, number, number] = [0, 0, 0, 0];
  constructor(c: Company) { this.c = c; this.g = c.g; this.base = Math.floor(Math.random() * 1e9) * 1e5; }

  private gid(q: Foe): number { return (q.gid ||= this.base + q.id); }
  // ── What the wild asks ─────────────────────────────────────────────────────
  /** Whom this one is after: whoever is nearest and can be seen. */
  prey(q: Foe): Friend | null {
    const { g } = this;
    const f = this.c.nearest(q.x, q.y, g.wild.tide ? 1e6 : 900, true);
    if (!f) return null;
    const mine = g.veil <= 0 && !g.lost && !g.busy && !g.abed;
    if (mine && Math.hypot(g.me.cx - q.x, g.me.cy - q.y) <= Math.hypot(f.cx - q.x, f.cy - q.y)) return null;
    return f;
  }
  /** Friends in a box, where they are seen here. */
  touched(x: number, y: number, w: number, h: number, out: Friend[]): Friend[] {
    out.length = 0;
    this.box = [Math.round(x), Math.round(y), Math.round(w), Math.round(h)];
    for (const f of this.c.friends.values()) if (f.here && !f.safe && f.struck <= 0 && !f.lost && !f.window && !f.abed && x < f.body.x + 10 && x + w > f.body.x && y < f.foot && y + h > f.body.y) out.push(f);
    return out;
  }
  /** Whether something in flight has met a friend, as far as one can see. */
  meets(x: number, y: number, w: number, h: number): boolean { return this.touched(x, y, w, h, []).length > 0; }
  strike(f: Friend, n: number, x: number, push: number, eats: number): boolean {
    f.struck = 0.35;
    this.c.tell('blow', [Math.round(n * 100) / 100, Math.round(x), push, eats, this.box], f.slot);
    return true;
  }
  struck(q: Foe, n: number, x: number, push: number): void { const b = this.blows.get(q); if (b) { b.n += n; b.push = Math.max(b.push, push); } else this.blows.set(q, { n, x, push }); }
  /** A friend who stands nearer to it than its own game does. */
  heir(q: Foe): Friend | null { return this.c.nearest(q.x, q.y, 620); }
  give(q: Foe, f: Friend): void {
    this.c.tell('yours', { r: this.row(q), life: Math.round(q.life), home: q.home, wake: q.wake }, f.slot);
    this.away(q, f.slot);
  }
  private away(q: Foe, slot: number): void { q.far = slot; q.heard = 0; q.track = new Track(q.body.x, q.body.y); }
  /** A friend's creature, moved as they tell. */
  follow(q: Foe, dt: number): void {
    const f = this.c.friends.get(q.far!);
    q.px = q.body.x;
    q.py = q.body.y;
    q.t += dt;
    q.life += dt;
    q.flash = Math.max(0, q.flash - dt);
    q.slow = Math.max(0, q.slow - dt);
    q.stun = Math.max(0, q.stun - dt);
    if (q.owed && (q.owedT -= dt) <= 0) q.owed = 0;
    q.heard += dt;
    if (q.st === 'die') { if (q.t > (q.keeper ? 1.6 : 0.6)) q.gone = true; return; }
    if (q.heard > FADES || !f) { q.gone = true; return; }
    q.track!.go(f.clock.shown(this.c.now));
    q.body.x = q.track!.x;
    q.body.y = q.track!.y;
    if (Math.hypot(q.body.x - q.px, q.body.y - q.py) > 60) { q.px = q.body.x; q.py = q.body.y; }
  }

  // ── Out ────────────────────────────────────────────────────────────────────
  private row(q: Foe): unknown[] {
    const flags = (q.dir < 0 ? LEFT : 0) | (q.awake ? AWAKE : 0) | (q.hung ? HUNG : 0) | (q.flash > 0 ? FLASH : 0) | (q.slow > 0 ? SLOW : 0) | (q.stun > 0 ? STUN : 0);
    const out: unknown[] = [this.gid(q), q.k.id, half(q.body.x), half(q.body.y), flags, STATES.indexOf(q.st), Math.round(q.t * 100) / 100, Math.ceil(q.hp), q.max];
    if (q.keeper) out.push(q.art, Math.round(q.ax), Math.round(q.ay), q.home ? [q.home.x, q.home.y, q.home.w] : 0);
    return out;
  }
  /** Once every step, when everything here has moved. */
  step(dt: number): void {
    const { g, c } = this;
    const { wild } = g;
    if (!c.friends.size) { this.blows.clear(); return; }
    for (const [q, b] of this.blows) {
      if (q.far !== null) c.tell('hit', [q.gid, Math.round(b.n * 10) / 10, Math.round(b.x), b.push, q.burn > 0 ? q.burn : 0, q.stun > 0.2 ? q.stun : 0, q.slow > 0.25 ? q.slow : 0], q.far);
      q.burn = 0;
    }
    this.blows.clear();
    // One that has just fallen: said once, and surely.
    for (const q of wild.foes) if (q.st === 'die') this.ended(q);
    for (const q of wild.shots) { if (q.told) continue; q.told = true; if (c.nearest(q.x, q.y, 900)) c.tell('shot', [half(q.x), half(q.y), Math.round(q.vx), Math.round(q.vy), q.g, q.turn, q.hurt, q.kind, q.life, q.r, q.color, q.eats ?? 0, q.mine ? 1 : 0, q.pierce, q.to ?? c.slot]); }
    for (const q of wild.zones) { if (q.told) continue; q.told = true; if (c.nearest(q.x + q.w / 2, q.y, 1000)) c.tell('zone', [Math.round(q.x), Math.round(q.y), q.w, q.h, Math.round((q.warn - q.t) * 100) / 100, q.live, q.hurt, q.kind, q.vx, q.color, q.mine ? 1 : 0]); }
    if (c.host) {
      const t = wild.tide;
      const text = t ? `${t.wave},${t.left},${t.from}` : '';
      if (text !== this.tide) { this.tide = text; this.tellTide(); }
    }
    for (const [id, t] of this.buried) if (t < c.now) this.buried.delete(id);
    if ((this.t -= dt) > 0) return;
    this.t = EVERY;
    const list: unknown[] = [];
    for (const q of wild.foes) if (q.far === null && !q.gone && q.st !== 'die' && c.nearest(q.x, q.y, SEES)) list.push(this.row(q));
    if (list.length) c.tell('foes', [Math.round(performance.now()), list], undefined, true);
  }
  /** One of ours is no more. */
  ended(q: Foe): void { if (q.far !== null || !q.gid || q.told) return; q.told = true; this.c.tell('gone', [q.gid, q.felled || q.hp <= 0 ? 1 : 0, q.by ?? this.c.slot]); }
  tellTide(to?: number): void { const t = this.g.wild.tide; this.c.tell('tide', t ? [t.wave, t.left, t.from] : 0, to); }

  // ── In ─────────────────────────────────────────────────────────────────────
  private shown(raw: unknown, from: number): Foe | null {
    if (!Array.isArray(raw)) return null;
    const [gid, k, x, y, flags, st, t, hp, max, art, ax, ay, home] = raw as [number, string, number, number, number, number, number, number, number, string?, number?, number?, unknown?];
    if (!Number.isFinite(gid) || !KNOWN.has(k) || !Number.isFinite(x) || !Number.isFinite(y) || this.buried.has(gid)) return null;
    const { foes } = this.g.wild;
    let q = foes.find((f) => f.gid === gid) ?? null;
    if (q && q.far === null) return null;
    if (!q) {
      if (foes.length > 90) return null;
      q = new Foe(k, x, y, { hp: 1 });
      q.gid = gid;
      this.away(q, from);
      q.body.x = q.px = x;
      q.body.y = q.py = y;
      q.track!.put(x, y);
      foes.push(q);
      if (q.keeper) this.g.wild.risen(q);
    }
    q.far = from;
    q.heard = 0;
    q.dir = flags & LEFT ? -1 : 1;
    q.awake = !!(flags & AWAKE);
    q.hung = !!(flags & HUNG);
    if (flags & FLASH && q.flash <= 0) q.flash = 0.08;
    if (flags & SLOW) q.slow = Math.max(q.slow, 0.2);
    if (flags & STUN) q.stun = Math.max(q.stun, 0.15);
    const now = STATES[st] ?? 'idle';
    if (now !== q.st && !q.beast && (now === 'tell' || now === 'act') && Math.hypot(this.g.me.cx - q.x, this.g.me.cy - q.y) < 420) this.g.sfx(now === 'act' ? (q.k.way === 'shoot' ? 'bolt' : 'swing') : q.keeper ? 'roar' : q.k.way === 'shoot' ? 'charge' : q.flies ? 'chirr' : 'skitter');
    if (now !== q.st || Math.abs(q.t - t) > 0.3) { q.st = now; q.t = t; }
    q.hp = Math.max(1, hp - q.owed);
    q.max = max;
    if (q.keeper) { q.art = art ?? ''; q.ax = ax ?? 0; q.ay = ay ?? 0; if (Array.isArray(home)) q.home = { x: num(home[0], 0), y: num(home[1], 0), w: num(home[2], 0) }; }
    return q;
  }
  hear(type: string, data: unknown, from: number): boolean {
    const { g, c } = this;
    const { wild } = g;
    switch (type) {
      case 'foes': {
        const [t, list] = Array.isArray(data) ? data : [];
        for (const raw of Array.isArray(list) ? list : []) { const q = this.shown(raw, from); q?.track!.push(num(t, 0), (raw as number[])[2]!, (raw as number[])[3]!); }
        return true;
      }
      case 'gone': {
        const [gid, dead, by] = Array.isArray(data) ? data as [number, number, number] : [0, 0, 0];
        this.buried.set(gid, c.now + 4000);
        const q = wild.foes.find((z) => z.gid === gid);
        if (!q || q.far === null) return true;
        if (!dead) { q.gone = true; if (q === wild.keeper) { wild.keeper = null; wild.settles(q); } return true; }
        q.hp = 0;
        wild.fallen(q, by === c.slot);
        return true;
      }
      case 'hit': {
        const [gid, n, x, push, burn, stun, slow] = Array.isArray(data) ? data as number[] : [];
        const q = wild.foes.find((z) => z.gid === gid);
        if (!q) return true;
        // It has just gone to somebody else: the blow follows it.
        if (q.far !== null) { if (q.far !== from) c.tell('hit', data, q.far); return true; }
        if (q.damage(num(n, 0, 0, 9999), num(x, q.x), num(push, 0, 0, 4), wild.field)) q.by = from;
        q.burn = Math.max(q.burn, num(burn, 0, 0, 8));
        q.stun = Math.max(q.stun, num(stun, 0, 0, q.keeper ? 0.6 : 4));
        q.slow = Math.max(q.slow, num(slow, 0, 0, 8));
        return true;
      }
      case 'blow': {
        const [n, x, push, eats, box] = (Array.isArray(data) ? data : []) as [number, number, number, number, number[]];
        // Whoever has got well out of it here, has got out of it.
        const b = g.me.body;
        const [bx, by, bw, bh] = (Array.isArray(box) ? box : []) as [number, number, number, number];
        if (!(b.x < bx + bw + 26 && b.x + b.w > bx - 26 && b.y < by + bh + 26 && b.y + b.h > by - 26)) return true;
        wild.harm(num(n, 0, 0, 20), num(x, g.me.cx), num(push, 0, 0, 3), num(eats, 0, 0, 200));
        return true;
      }
      case 'yours': {
        const d = obj(data);
        const q = this.shown(d.r, from);
        if (!q) return true;
        q.far = null;
        q.track = null;
        q.life = num(d.life, 0, 0);
        const h = obj(d.home);
        if (d.home) q.home = { x: num(h.x, 0), y: num(h.y, 0), w: num(h.w, 0) };
        q.wake = d.wake === true;
        return true;
      }
      case 'shot': {
        const [x, y, vx, vy, gr, turn, hurt, kind, life, r, color, eats, mine, pierce, to] = (Array.isArray(data) ? data : []) as [number, number, number, number, number, number, number, string, number, number, string, number, number, number, number];
        if (![x, y, vx, vy].every(Number.isFinite) || wild.shots.length > 200) return true;
        const q: Shot = { x, y, vx, vy, g: num(gr, 0), turn: num(turn, 0), hurt: num(hurt, 0, 0, 200), kind: String(kind), life: num(life, 1, 0, 6), mine: mine === 1, r: num(r, 4, 1, 20), pierce: num(pierce, 0, 0, 20), hit: new Set(), color: String(color), told: true, far: true, to: num(to, from), ...(eats ? { eats: num(eats, 0) } : {}) };
        wild.shots.push(q);
        return true;
      }
      case 'zone': {
        const [x, y, w, h, warn, live, hurt, kind, vx, color, mine] = (Array.isArray(data) ? data : []) as [number, number, number, number, number, number, number, string, number, string, number];
        if (![x, y, w, h].every(Number.isFinite) || wild.zones.length > 200) return true;
        const q: Zone = { x, y, w, h, warn: num(warn, 0, 0), live: num(live, 0, 0, 6), t: 0, hurt: num(hurt, 0, 0, 20), kind: String(kind), vx: num(vx, 0), hit: kind === 'hush', mine: mine === 1, color: String(color), told: true, far: true };
        wild.zones.push(q);
        return true;
      }
      case 'tide': if (from === 0) wild.tideCame(Array.isArray(data) ? { wave: num(data[0], 0), left: num(data[1], 0), from: data[2] === -1 ? -1 : 1 } : null); return true;
      case 'turned': if (from === 0) if (Array.isArray(data) && data[0]) wild.spoils(data[1] === 1); return true;
      case 'flare': if (Array.isArray(data)) wild.flash(num(data[0], 0), data[1] === 1); return true;
      case 'star': if (from === 0) wild.starFalls(Math.floor(num(data, 30, 0, g.w.cols - 1))); return true;
      default: return false;
    }
  }
  /** Somebody has gone, or their game has: what was theirs near here is ours now, or nobody's. */
  left(slot: number): void {
    const { g, c } = this;
    for (const q of g.wild.foes) {
      if (q.far !== slot || q.st === 'die') continue;
      const mine = Math.hypot(g.me.cx - q.x, g.me.cy - q.y);
      let nearer = false;
      for (const f of c.friends.values()) if (f.slot !== slot && f.here) { const d = Math.hypot(f.cx - q.x, f.cy - q.y); if (d < mine || (d === mine && f.slot < c.slot)) nearer = true; }
      if (nearer || mine > 700) continue;
      q.far = null;
      q.track = null;
      q.told = false;
    }
  }
  /** Whoever has just come hears how the night stands. */
  greet(slot: number): void { if (this.c.host && this.g.wild.tide) this.tellTide(slot); }
}

