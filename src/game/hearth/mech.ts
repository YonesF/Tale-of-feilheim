/**
 * Things that move other things (T-176): levers, plates and eyes pull ribbons; gates, trapdoors, lamps, machines and
 * lifts answer them; platforms go up and down their ropes, and a rope between two posts carries whoever holds on.
 */
import { objOf } from './data/objects.ts';
import { answers, lampish, LIFT, pulls, ROPE } from './data/ribbons.ts';
import { DAY } from './data/balance.ts';
import type { HearthGame } from './game.ts';
import type { Placed } from './world.ts';

/** A lift's platform: where its boards are, in px, and between which rows it runs. */
export interface Car { readonly t: Placed; y: number; py: number; v: number; to: number | null; readonly top: number; readonly foot: number; on: boolean; spin: number; /** Among friends (T-180): whether it is this game that moves it, and where it is said to be if not. */ mine: boolean; there: number | null }
export interface Rope { readonly a: Placed; readonly b: Placed }
export class Mech {
  readonly cars: Car[] = [];
  readonly ropes: Rope[] = [];
  private pullers: Placed[] = [];
  private answering: Placed[] = [];
  private was = new Map<string, boolean>();
  private t = 0;
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }

  /** Finds everything of the kind again, after something was built or taken down. */
  read(): void {
    const { w } = this.g;
    this.pullers = [];
    this.answering = [];
    const old = new Map(this.cars.map((q) => [q.t.id, q]));
    this.cars.length = 0;
    const posts: Placed[] = [];
    for (const t of w.things.values()) {
      const o = objOf(t.k);
      if (pulls(o)) this.pullers.push(t);
      if (t.d?.ribbon && answers(o)) this.answering.push(t);
      if (t.k === 'ropeway') posts.push(t);
      if (t.k === 'lift-wheel') {
        const [top, foot] = this.shaft(t);
        const q = old.get(t.id);
        const y = Math.max(top, Math.min(foot, q ? q.y : Number(t.d?.at ?? top)));
        this.cars.push({ t, y, py: y, v: q?.v ?? 0, to: q && q.to !== null ? Math.max(top, Math.min(foot, q.to)) : null, top, foot, on: q?.on ?? false, spin: q?.spin ?? 0, mine: q?.mine ?? this.g.leads, there: q?.there ?? null });
      }
    }
    this.strung(posts);
    for (const r of new Set(this.pullers.map((t) => String(t.d?.ribbon ?? '')))) if (r && !this.was.has(r)) this.was.set(r, this.on(r));
  }
  /** Highest and lowest its boards can go. */
  private shaft(t: Placed): [number, number] {
    const { w } = this.g;
    let r = t.r + 2;
    while (r - t.r < LIFT.deep && !w.solid(t.c, r) && !w.solid(t.c + 1, r)) r++;
    const foot = r * 16;
    return [Math.min(foot, (t.r + 4) * 16), foot];
  }
  /** Every post reaches for the nearest to its right that it can see. */
  private strung(posts: Placed[]): void {
    this.ropes.length = 0;
    posts.sort((a, b) => a.c - b.c);
    for (const a of posts) {
      const b = posts.find((q) => q.c > a.c + 2 && q.c - a.c <= ROPE.far && Math.abs(q.r - a.r) <= ROPE.high && this.clear(a, q));
      if (b) this.ropes.push({ a, b });
    }
  }
  /** Where a rope hangs, 0 to 1 along it. */
  at(q: Rope, k: number): { x: number; y: number } {
    const [x0, y0, x1, y1] = [q.a.c * 16 + 8, q.a.r * 16 + 5, q.b.c * 16 + 8, q.b.r * 16 + 5];
    return { x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k + Math.abs(x1 - x0) * ROPE.sag * 4 * k * (1 - k) };
  }
  private clear(a: Placed, b: Placed): boolean {
    const n = Math.ceil((b.c - a.c) * 1.5);
    for (let i = 1; i < n; i++) { const p = this.at({ a, b }, i / n); if (this.g.w.solid(Math.floor(p.x / 16), Math.floor(p.y / 16)) || this.g.w.solid(Math.floor(p.x / 16), Math.floor((p.y + 20) / 16))) return false; }
    return true;
  }
  ropeOf(t: Placed): Rope[] { return this.ropes.filter((q) => q.a === t || q.b === t); }

  /** Whether a ribbon is pulled now. */
  on(r: string): boolean { return !!this.g.s.ribbons[r] || this.pullers.some((t) => t.k !== 'lever' && t.d?.ribbon === r && t.d.open === true); }
  /** Friends have pulled something: what followed from it, they tell of themselves. */
  heard(): void { for (const r of this.was.keys()) this.was.set(r, this.on(r)); }
  pull(t: Placed): void {
    const { g } = this;
    const r = String(t.d!.ribbon);
    g.s.ribbons[r] = !g.s.ribbons[r];
    for (const q of this.pullers) if (q.k === 'lever' && q.d?.ribbon === r) q.d = { ...q.d, open: g.s.ribbons[r]! };
    g.sfx('bolt');
    g.first('lever');
    this.ask(r);
  }
  /** Ties a thing to a ribbon, or to none. */
  tie(t: Placed, r: string | null, other = false): void {
    const d = { ...t.d };
    if (r) d.ribbon = r; else delete d.ribbon;
    if (other) d.other = true; else delete d.other;
    if (t.k === 'lever' && r) d.open = !!this.g.s.ribbons[r];
    t.d = d;
    this.read();
    if (r) { this.was.set(r, this.on(r)); if (answers(objOf(t.k))) this.move(t, this.on(r) !== other, false); }
  }
  private ask(r: string): void {
    const now = this.on(r);
    if (this.was.get(r) === now) return;
    this.was.set(r, now);
    for (const t of this.answering) if (t.d?.ribbon === r) this.move(t, now !== !!t.d.other, true);
  }
  private move(t: Placed, on: boolean, loud: boolean): void {
    const { g } = this;
    const o = objOf(t.k);
    const d = (t.d ??= {});
    if (t.k === 'portcullis' || t.k === 'hatch') { this.gate(t, on, loud); return; }
    if (t.k === 'lift-wheel') { const q = this.cars.find((z) => z.t === t); if (q && loud) { q.mine = true; q.to = on ? q.foot : q.top; g.sfx('bellChain'); } return; }
    if (o.machine) { d.off = !on; return; }
    if (lampish(o)) { if (on) delete d.out; else d.out = true; if (loud) g.sfx(on ? 'kindle' : 'ash'); g.changed(); return; }
    if (loud && on) g.sfx(t.k === 'alarm-bell' ? 'bell' : 'chime');
  }
  gate(t: Placed, open: boolean, loud = true): void {
    const { g } = this;
    if (!!t.d?.open === open && !!t.d?.up === open) return;
    t.d = { ...t.d, open, up: open };
    g.w.bar(t);
    if (loud) g.sfx(t.k === 'hatch' ? 'door' : 'gate');
    // Whoever stood on it does not stand on it now; whoever stands in it is set beside it.
    if (!open && t.k === 'portcullis') { const p = g.me; if (Math.floor(p.cx / 16) === t.c && p.foot > t.r * 16 && p.foot <= (t.r + 3) * 16 + 2 && t.d.sealed) p.body.x = (t.c + (p.facing > 0 ? 1.2 : -0.8)) * 16; }
  }

  step(dt: number): void {
    const { g } = this;
    const p = g.me;
    if ((this.t += dt) > 0.12) {
      this.t = 0;
      const dark = g.hour >= DAY.night - 0.02 && g.hour < DAY.late;
      if (g.leads) for (const t of this.pullers) {
        if (t.k === 'lever') continue;
        const open = t.k === 'dusk-eye' ? dark : this.pressed(t);
        if (!!t.d?.open === open) continue;
        t.d = { ...t.d, open };
        if (t.k === 'floor-plate') g.sfx(open ? 'bolt' : 'notch');
        if (t.d.ribbon) this.ask(String(t.d.ribbon));
        g.vaults.pressed(t, open);
      }
    }
    // Platforms.
    p.deck = null;
    for (const q of this.cars) {
      q.py = q.y;
      const over = p.cx > q.t.c * 16 - 2 && p.cx < (q.t.c + 2) * 16 + 2;
      q.on = over && Math.abs(p.foot - q.y) < 3 && p.body.grounded;
      const k = g.input;
      const dir = q.on && !g.busy ? (k.isDown('down') ? 1 : 0) - (k.isDown('up') ? 1 : 0) : 0;
      if (dir) { q.to = null; q.mine = true; }
      if (!q.mine) {
        // A friend has it: it goes as they say, and evenly between two words of theirs.
        if (q.there !== null) { q.there = Math.max(q.top, Math.min(q.foot, q.there + q.v * dt)); q.y += q.v * dt + (q.there - q.y) * Math.min(1, dt * 10); if (Math.abs(q.there - q.y) > 60 || (!q.v && Math.abs(q.there - q.y) < 0.3)) q.y = q.there; q.y = Math.max(q.top, Math.min(q.foot, q.y)); }
        q.spin += Math.abs(q.y - q.py) * 0.06;
        if (over && (q.on || (p.foot <= q.py + 5 && p.foot >= q.py - 22))) p.deck = { y: q.y, v: q.v, x0: q.t.c * 16, x1: (q.t.c + 2) * 16, was: q.py };
        continue;
      }
      let want = dir * LIFT.speed;
      if (!dir && q.to !== null) want = Math.sign(q.to - q.y) * LIFT.speed;
      if (!dir && q.to === null && Math.abs(q.v) > 4) { const s = this.stop(q); if (s !== null) { q.to = s; want = Math.sign(s - q.y) * LIFT.speed; } }
      q.v += Math.max(-LIFT.gain * dt, Math.min(LIFT.gain * dt, want - q.v));
      if (Math.abs(q.v) < 1 && !want) q.v = 0;
      let y = q.y + q.v * dt;
      if (q.to !== null && !dir && Math.sign(q.to - q.y) !== Math.sign(q.to - y)) { y = q.to; q.to = null; q.v = 0; g.sfx('bolt'); }
      if (y <= q.top || y >= q.foot) { y = Math.max(q.top, Math.min(q.foot, y)); q.v = 0; }
      q.y = y;
      q.spin += Math.abs(q.y - q.py) * 0.06;
      if (q.y !== q.py) { q.t.d = { ...q.t.d, at: Math.round(q.y) }; if (Math.floor(q.spin) !== Math.floor(q.spin - Math.abs(q.y - q.py) * 0.06) && Math.floor(q.spin) % 2 === 0) g.sfx('notch'); }
      if (over && (q.on || (p.foot <= q.py + 5 && p.foot >= q.py - 22))) p.deck = { y: q.y, v: q.v, x0: q.t.c * 16, x1: (q.t.c + 2) * 16, was: q.py };
    }
  }
  /** Where a floor beside the shaft meets the boards. */
  private stop(q: Car): number | null {
    const { w } = this.g;
    const floor = (c: number, r: number) => (w.solid(c, r) || w.forPlayer.cell(c, r) !== 0) && !w.solid(c, r - 1);
    const at = Math.round(q.y / 16);
    for (const r of [at, at + Math.sign(q.v), at - Math.sign(q.v)]) if (r * 16 >= q.top && r * 16 <= q.foot && (floor(q.t.c - 1, r) || floor(q.t.c + 2, r))) return r * 16;
    return null;
  }
  private pressed(t: Placed): boolean {
    const { g } = this;
    const x0 = t.c * 16;
    const y = (t.r + 1) * 16;
    const by = (x: number, foot: number) => x > x0 - 3 && x < x0 + 35 && Math.abs(foot - y) < 4;
    if (by(g.me.cx, g.me.foot) || g.company?.friendly.some((f) => by(f.cx, f.foot))) return true;
    if (g.wild.foes.some((f) => by(f.x, f.foot)) || g.town.walkers.some((q) => by(q.x, q.y))) return true;
    return [0, 1].some((i) => { const q = g.w.thing(t.c + i, t.r, 1); return !!q && q !== t; });
  }
  /** The platform somebody beside its shaft could call. */
  call(): Car | null {
    const p = this.g.me;
    return this.cars.find((q) => !q.on && !this.g.company?.friendly.some((f) => this.under(f) === q) && Math.abs(p.cx - (q.t.c + 1) * 16) < 44 && p.foot >= q.top - 4 && p.foot <= q.foot + 4 && Math.abs(q.y - p.foot) > 6) ?? null;
  }
  /** The platform somebody stands on. */
  under(f: { readonly cx: number; readonly foot: number }): Car | null { return this.cars.find((q) => f.cx > q.t.c * 16 - 2 && f.cx < (q.t.c + 2) * 16 + 2 && Math.abs(f.foot - q.y) < 22) ?? null; }
  summon(q: Car): void { q.mine = true; q.to = Math.max(q.top, Math.min(q.foot, Math.round(this.g.me.foot / 16) * 16)); this.g.sfx('bellChain'); this.g.first('lift'); }
  /** Takes hold of the rope toward the side one faces, or the only one there is. */
  ride(t: Placed): boolean {
    const { g } = this;
    const list = this.ropeOf(t);
    if (!list.length) return false;
    const q = list.find((z) => (z.a === t ? 1 : -1) === g.me.facing) ?? list[0]!;
    const from = q.a === t ? 0 : 1;
    const len = Math.hypot(q.b.c - q.a.c, q.b.r - q.a.r) * 16;
    g.me.glide = { k: from, dir: from ? -1 : 1, v: 40, len, at: (k) => this.at(q, k) };
    g.me.facing = from ? -1 : 1;
    g.sfx('bow');
    g.first('ropeway');
    return true;
  }
}
