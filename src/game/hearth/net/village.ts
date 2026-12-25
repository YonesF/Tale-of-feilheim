/**
 * The people, the animals and the lifts of a shared world (T-180). Neighbours and animals live in the host's game, and the
 * others see them walk; whoever meets somebody on the way sees them alone in their own game, and friends near by see them
 * too. A lift is moved by whoever has it under their feet or has called it last.
 */
import { itemOf, ITEMS } from '../data/items.ts';
import { PEOPLE } from '../data/people.ts';
import { num } from '../save.ts';
import type { HearthGame } from '../game.ts';
import type { Beast } from '../herd.ts';
import type { Mood, Walker } from '../town.ts';
import type { Company } from './company.ts';
import { Track } from './track.ts';

const EVERY = { walkers: 1 / 8, herd: 1 / 9, cars: 1 / 13 } as const;
const SEES = 900;
const FADES = 2;
const KINDS = ['guest', 'folk', 'trader', 'passer'] as const;
const DOING = ['go', 'look', 'wait', 'leave', 'work', 'rest', 'idle'] as const;
const LEFT = 1, LOST = 2, WALKS = 4, PALE = 8, LAMP = 16, WARM = 32, CART = 64, FLIES = 128, UP = 256;
const LOOK = /^[a-z][a-z0-9-]{0,30}$/;

export class Village {
  private readonly c: Company;
  private readonly g: HearthGame;
  private walkT = 0;
  private herdT = 0;
  private carT = 0;
  /** Lifts that stood still when they were last told of. */
  private readonly still = new Map<number, number>();
  private readonly tracks = new Map<Beast, Track>();
  constructor(c: Company) { this.c = c; this.g = c.g; }

  step(dt: number): void {
    const { c, g } = this;
    if (!c.friends.size) return;
    const t = Math.round(performance.now());
    if ((this.walkT -= dt) <= 0) {
      this.walkT = EVERY.walkers;
      const list = g.town.walkers.filter((q) => q.far === undefined && c.nearest(q.x, q.y, SEES)).map((q) => this.row(q));
      if (list.length) c.tell('folk', [t, list], undefined, true);
    }
    if (c.host && (this.herdT -= dt) <= 0) {
      this.herdT = EVERY.herd;
      const list: unknown[] = [];
      g.herd.list.forEach((b) => { if (c.nearest(b.body.x, b.body.y, SEES)) list.push([g.s.herd.indexOf(b.q), Math.round(b.body.x * 2) / 2, Math.round(b.body.y * 2) / 2, (b.dir < 0 ? LEFT : 0) | (b.walk ? WALKS : 0) | (b.body.grounded ? 0 : UP) | (b.bite > 0 ? WARM : 0)]); });
      if (list.length) c.tell('herd', [t, list], undefined, true);
    }
    if ((this.carT -= dt) <= 0) {
      this.carT = EVERY.cars;
      for (const q of g.mech.cars) {
        if (!q.mine) continue;
        const moving = Math.abs(q.v) > 0.5;
        // Under way it is told often, and once more, for certain, where it has come to rest.
        if (moving) { this.still.delete(q.t.id); c.tell('car', [q.t.id, Math.round(q.y * 2) / 2, Math.round(q.v)], undefined, true); } else if (this.still.get(q.t.id) !== q.y) { this.still.set(q.t.id, q.y); c.tell('car', [q.t.id, q.y, 0]); }
      }
    }
  }
  private row(q: Walker): unknown[] {
    const flags = (q.dir < 0 ? LEFT : 0) | (q.lost ? LOST : 0) | (q.walk ? WALKS : 0) | (q.pale ? PALE : 0) | (q.lamp ? LAMP : 0) | (q.warm ? WARM : 0) | (q.cart ? CART : 0) | (q.kind2 === 'fly' ? FLIES : 0);
    const b = q.bubble;
    return [q.id, KINDS.indexOf(q.kind), q.who ?? 0, q.look, Math.round(q.x * 2) / 2, Math.round(q.y * 2) / 2, flags, DOING.indexOf(q.doing), Math.round(q.fade * 20) / 20, b ? [b.icon ?? 0, b.mood ?? 0] : 0, q.buyer?.want ?? 0, q.beast ?? 0, Math.round(q.air ?? 0), q.pace ?? 0];
  }
  /** A walker of another game, as they tell of it. */
  follow(q: Walker, dt: number): void {
    const f = this.c.friends.get(q.far!);
    q.px = q.x;
    q.py = q.y;
    q.t += dt;
    if (q.bubble && (q.bubble.t -= dt) <= 0) delete q.bubble;
    q.heard = (q.heard ?? 0) + dt;
    if (!f || q.heard > FADES) { q.fade -= dt * 2; if (q.fade <= 0) q.fade = -1; return; }
    q.track!.go(f.clock.shown(this.c.now));
    q.x = q.track!.x;
    q.y = q.track!.y;
    if (Math.abs(q.x - q.px) > 40) { q.px = q.x; q.py = q.y; }
  }
  /** An animal of the host's, as they tell of it. */
  trail(b: Beast, dt: number): void {
    b.px = b.body.x;
    b.py = b.body.y;
    b.t += dt;
    b.love = Math.max(0, b.love - dt);
    b.bite = Math.max(0, b.bite - dt);
    const q = this.tracks.get(b);
    const f = this.c.friends.get(0);
    if (!q || !f) return;
    q.go(f.clock.shown(this.c.now));
    b.body.x = q.x;
    b.body.y = q.y;
    if (Math.hypot(b.body.x - b.px, b.body.y - b.py) > 40) { b.px = b.body.x; b.py = b.body.y; }
  }
  /** Asks the host to see to somebody who walks there. */
  ask(q: Walker, what: 'away' | 'stay' | 'given' | 'whole', more = ''): void { this.c.tell('ask', [q.id, what, more], q.far); }
  hear(type: string, data: unknown, from: number): void {
    const { g, c } = this;
    if (!Array.isArray(data)) return;
    switch (type) {
      case 'folk': {
        const t = num(data[0], 0);
        for (const raw of Array.isArray(data[1]) ? data[1] : []) this.walker(raw, t, from);
        return;
      }
      case 'herd': {
        if (from !== 0) return;
        for (const raw of Array.isArray(data[1]) ? data[1] : []) {
          const [i, x, y, flags] = raw as [number, number, number, number];
          const b = g.herd.list.find((q) => q.q === g.s.herd[i]);
          if (!b || !Number.isFinite(x) || !Number.isFinite(y)) continue;
          let q = this.tracks.get(b);
          if (!q) { q = new Track(x, y); this.tracks.set(b, q); }
          q.push(num(data[0], 0), x, y);
          b.dir = flags & LEFT ? -1 : 1;
          b.walk = !!(flags & WALKS);
          b.body.grounded = !(flags & UP);
          if (flags & WARM && b.bite <= 0) b.bite = 0.3;
        }
        return;
      }
      case 'car': {
        const [id, y, v] = data as [number, number, number];
        const q = g.mech.cars.find((z) => z.t.id === id);
        if (q && Number.isFinite(y)) { q.mine = false; q.to = null; q.there = y; q.v = num(v, 0, -400, 400); }
        return;
      }
      case 'ask': {
        const [id, what, more] = data as [number, string, string];
        const q = g.town.walkers.find((z) => z.id === id && z.far === undefined);
        if (q) g.town.asked(q, what, ITEMS.has(more) ? more : null);
        return;
      }
      case 'pet': if (c.host) g.herd.called(num(data[0], -1), from, data[1] === 1); return;
      case 'coins': g.coins(num(data[0], 0), num(data[1], 0), num(data[2], 0, 0)); return;
      case 'vault': { const t = g.w.things.get(num(data[0], 0)); if (t && Math.hypot(t.c * 16 - g.me.cx, t.r * 16 - g.me.cy) < 420) g.vaults.prize(t, String(data[1])); return; }
      default:
    }
  }
  private walker(raw: unknown, t: number, from: number): void {
    const { g } = this;
    if (!Array.isArray(raw)) return;
    const [id, kind, who, look, x, y, flags, doing, fade, bubble, want, beast, air, pace] = raw as unknown[];
    const text = (v: unknown): string => (typeof v === 'string' && LOOK.test(v) ? v : '');
    const k = KINDS[num(kind, -1)];
    if (!k || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isInteger(id) || !text(look)) return;
    const f = num(flags, 0);
    let q = g.town.walkers.find((z) => z.far === from && z.id === id);
    if (!q) {
      if (g.town.walkers.length > 60) return;
      const name = PEOPLE.some((p) => p.id === who) ? (who as string) : null;
      q = g.town.passer({ id: id as number, kind: k, who: name, look: text(look), x: x as number, y: y as number, far: from, track: new Track(x as number, y as number) });
      if (text(beast)) q.beast = text(beast);
      if (num(pace, 0)) q.pace = num(pace, 0, 0, 400);
    }
    q.heard = 0;
    q.track!.push(t, x as number, y as number);
    q.dir = f & LEFT ? -1 : 1;
    q.lost = !!(f & LOST);
    q.walk = !!(f & WALKS);
    q.pale = !!(f & PALE);
    q.lamp = !!(f & LAMP);
    q.warm = !!(f & WARM);
    q.cart = !!(f & CART);
    q.kind2 = f & FLIES ? 'fly' : undefined;
    q.air = num(air, 0, -400, 400);
    const now = DOING[num(doing, 6)] ?? 'idle';
    if (now !== q.doing) { q.doing = now; q.t = 0; }
    q.fade = Math.max(0.02, num(fade, 1, 0, 1));
    if (Array.isArray(bubble)) { const icon = typeof bubble[0] === 'string' && ITEMS.has(bubble[0]) ? itemOf(bubble[0]).id : undefined; const mood = text(bubble[1]) as Mood; if (icon !== q.bubble?.icon || !q.bubble || (mood || undefined) !== q.bubble.mood) q.bubble = { ...(icon ? { icon } : {}), ...(mood ? { mood } : {}), t: 0.5 }; else q.bubble.t = 0.5; } else delete q.bubble;
    q.wish = text(want);
  }
  left(slot: number): void { for (const q of this.g.town.walkers) if (q.far === slot) q.heard = 99; for (const q of this.g.mech.cars) if (!q.mine && this.c.host) q.mine = true; }
}
