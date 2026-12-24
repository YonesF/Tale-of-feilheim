/**
 * The spark (T-177). It has left the fire and hovers over the next thing one could do, or at the edge of the picture on
 * the side it lies. It says nothing and stops nobody; where a hand has not done a thing yet, it holds up a picture of how.
 */
import { EMBER } from './data/balance.ts';
import { itemOf } from './data/items.ts';
import { objOf } from './data/objects.ts';
import { PEOPLE } from './data/people.ts';
import { T_BURIED } from './data/tiles.ts';
import { count } from './rules/bag.ts';
import { now, type Do, type Eyes, type Now } from './rules/next.ts';
import { bedFor } from './rules/rooms.ts';
import type { HearthGame } from './game.ts';
import type { Placed } from './world.ts';

/** A picture of what the hands should do: walk, jump, click, or press the key that uses things. */
export type Lesson = 'walk' | 'jump' | 'click' | 'use' | 'make' | null;
/** A thing is known after so many times. */
const LEARNT: Readonly<Record<Do | 'walk' | 'jump', number>> = { put: 2, take: 2, use: 3, make: 2, wait: 0, walk: 1, jump: 2 };
/** So many columns to each side are looked at for walls and cliffs. */
const WAY = 90;
/** Seconds on the same step before the spark comes to help somebody who knows their way about. */
const STUCK = 40;
const ASTRAY = 32;
/** So many cells farther may dry ore lie before one is sent to some that lies under water. */
const WET = 40;
export class Guide {
  /** What to do now, and for what. */
  now: Now | null = null;
  /** Where, in the world; and the thing itself if it is one. */
  at: { x: number; y: number; top: number; id: number } | null = null;
  lesson: Lesson = null;
  /** Where the spark is, on its way to where it should be. */
  readonly spark = { x: 0, y: 0, on: 0 };
  private t = 0;
  private same = 0;
  private count = '';
  private stuckT = 0;
  private walked = 0;
  /** The wide look round for ore, kept for a while: it takes long, and rock does not run away. */
  private wide: { key: string; t: number; at: Guide['at'] } = { key: '', t: 0, at: null };
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }

  eyes(): Eyes {
    const { g } = this;
    const stores = g.homeThings.filter((t) => t.bag && objOf(t.k).tags.includes('store') && !objOf(t.k).tags.includes('lost'));
    const bags = [g.s.me.bag, ...stores.map((t) => t.bag!)];
    // What is on its way into the bag counts as well, or the plaque would jump back and forth.
    const total = (list: typeof bags) => (id: string): number => list.reduce((n, b) => n + count(b, id), 0) + g.drops.reduce((n, d) => (d.id === id && d.t < 1.6 && Math.abs(d.x - g.me.cx) + Math.abs(d.y - g.me.cy) < 90 ? n + d.n : n), 0);
    const fire = g.w.things.get(g.s.hearth.thing);
    return {
      have: total(bags),
      near: total(g.bags()),
      byFire: total([g.s.me.bag, ...stores.filter((t) => !!g.power.stores || (fire && Math.abs(t.c - fire.c) < 13 && Math.abs(t.r - fire.r) < 13)).map((t) => t.bag!)]),
      fits: (id) => g.fits(id),
      stands: (id) => g.homeThings.some((t) => { const o = objOf(t.k); return o.id === id || o.station === id || o.tags.includes(id); }),
      folk: g.folk,
      goods: g.homeThings.reduce((n, t) => n + (objOf(t.k).shows && t.bag ? t.bag.filter(Boolean).length : 0), 0),
      waits: g.town.walkers.some((q) => q.who && q.doing === 'wait'),
      ...g.town.hopes,
      // As long as the fire fetches whoever is astray, the plaque sends them home in time.
      cold: g.s.path === 1 && g.s.hearth.level < 4 && !g.home && !!fire && g.s.me.ember < g.q.most * EMBER.low,
      left: !!g.s.tally.lost && [...g.w.things.values()].some((t) => t.k === 'satchel-lost' && !t.d?.rest && Number(t.d?.day ?? 0) >= g.s.day - 1 && !!t.bag?.some(Boolean)),
      keeps: [...bags, ...g.homeThings.filter((t) => objOf(t.k).shows && t.bag).map((t) => t.bag!)].some((b) => b.some((q) => { const k = q && itemOf(q.id).keepsake; return !!k && !g.s.folk[k.of]?.home && (g.s.folk[k.of]?.back ?? 0) < 3; })),
      get guest(): Eyes['guest'] { const p = PEOPLE.find((q) => { const f = g.s.folk[q.id]; return f && f.back >= 2 && !f.home; }); return p ? { name: p.name, wants: p.wants, bed: bedFor(g.w, g.rooms, g.s.folk, p.wants) ? 2 : bedFor(g.w, g.rooms, g.s.folk, p.wants, true) ? 1 : 0 } : null; },
    };
  }
  /** How well a hand knows something: counted with everything else that is counted. */
  private knows(k: Do | 'walk' | 'jump'): boolean { return (this.g.s.tally[`did:${k}`] ?? 0) >= LEARNT[k]; }
  did(k: Do | 'walk' | 'jump'): void { if (!this.knows(k)) this.g.s.tally[`did:${k}`] = (this.g.s.tally[`did:${k}`] ?? 0) + 1; this.t = 0; }
  /** Nothing has come of it for a while, down in a hole or far out: the fire offers to fetch whoever it is. */
  get astray(): boolean { const { g } = this; const cold = this.now?.step.key === 'warm'; return (cold || this.same > (g.under > 12 ? ASTRAY / 3 : ASTRAY)) && g.fetches && (g.under > 1 || Math.abs(g.me.cx - (g.hearthAt()?.x ?? g.me.cx)) > (cold ? 400 : 900)); }
  /** Looks again at once: something has changed. */
  again(): void { this.t = 0; }
  /** Somewhere else all at once: whoever was astray is not any more. */
  fresh(): void { this.same = 0; this.t = 0; }

  step(dt: number, pushing: boolean): void {
    const { g } = this;
    const p = g.me;
    if ((this.t -= dt) <= 0) { this.t = 0.6; this.look(); }
    this.same += dt;
    this.wide.t -= dt;
    if (Math.abs(p.body.vx) > 20) this.walked += Math.abs(p.body.vx) * dt;
    if (this.walked > 40 && !this.knows('walk')) this.did('walk');
    // Against a step, and not jumping.
    this.stuckT = pushing && p.body.grounded && Math.abs(p.body.vx) < 6 ? this.stuckT + dt : Math.max(0, this.stuckT - dt * 2);
    if (!p.body.grounded && p.body.vy < -120 && this.stuckT > 0) { this.stuckT = 0; this.did('jump'); }
    this.lesson = this.teach();
    this.fly(dt);
  }
  private teach(): Lesson {
    const { g } = this;
    if (!g.s.guide || g.busy || g.hands.build) return null;
    if (this.stuckT > 0.35 && !this.knows('jump')) return 'jump';
    const step = this.now?.step;
    if (!step) return null;
    if (step.do === 'make' && !this.knows('make') && (step.at === 'hand' || !this.at)) return 'make';
    const near = this.at && Math.hypot(this.at.x - g.me.cx, this.at.y - g.me.cy) < (g.hands.reach + 0.4) * 16;
    if (step.do === 'put') return this.knows('put') ? null : 'click';
    if (!this.at || near === null) return null;
    if (!near) return this.knows('walk') ? null : 'walk';
    // The words over a thing already say which key it is.
    if (this.at.id < 0) return null;
    if (step.do === 'use' || step.do === 'make') return this.knows(step.do) || g.focus?.t.id === this.at.id ? null : 'use';
    return this.knows(step.do) || step.do !== 'take' ? null : 'click';
  }
  /** Whether it shows itself: always at the beginning, and later to somebody who has been at one thing for long. */
  get shows(): boolean { const { g } = this; return g.s.guide && !g.busy && !!this.now && !g.wild.tide && !g.wild.keeper && ((g.s.path === 1 && g.s.hearth.level < 3) || this.same > STUCK || !!this.now.wish); }

  private look(): void {
    const { g } = this;
    // While the fire is still eating, nothing is asked of anybody.
    if (g.feeding) return;
    // Nor while something is going up: a moment later it stands there and counts.
    if (g.raising.busy) { this.t = 1.1; return; }
    if (g.settling && this.now?.step.do === 'put') { this.t = 0.15; return; }
    const was = this.now?.step.key;
    // While a Tide is at the doors there is one thing to do, and the glass already says so.
    this.now = g.wild.tide ? null : now(g.s, this.eyes());
    const step = this.now?.step;
    const c = `${step?.key}:${step?.have ?? ''}`;
    if (c !== this.count) { this.count = c; this.same = 0; }
    if (step?.key !== was) this.at = null;
    this.at = step ? this.find() : null;
    g.hud.now(this.now);
  }
  /** The nearest thing, or the nearest ground, that the step is about. */
  private find(): Guide['at'] {
    const { g } = this;
    const { w, me: p } = g;
    const step = this.now!.step;
    const c0 = p.cx / 16;
    const r0 = p.cy / 16;
    // Things are set down in the light, and not at its very edge; whoever is far from it is led back first.
    if (step.do === 'put') { const h = step.id === 'hearth' || (g.deep >= 6 && g.me.foot / 16 < w.top[Math.floor(g.me.cx / 16)]! + 2) ? null : w.things.get(g.s.hearth.thing); if (h) return { x: h.c * 16 + 24, y: h.r * 16 + 16, top: h.r * 16, id: h.id }; const kit = itemOf(step.id).kit; const q = kit ? g.raising.spot(kit, Math.floor(c0), Math.floor(p.foot / 16)) : null; return q ? { ...q, top: q.y - 24, id: -4 } : null; }
    // In the light everything one has built is at hand; from outside, one goes home to it.
    if (step.do === 'make' && step.at !== 'hand') { const h = g.home ? null : w.things.get(g.s.hearth.thing); return h ? { x: h.c * 16 + 24, y: h.r * 16 + 16, top: h.r * 16, id: h.id } : null; }
    if (step.key === 'warm') { const h = w.things.get(g.s.hearth.thing); return h ? { x: h.c * 16 + 24, y: h.r * 16 + 16, top: h.r * 16, id: h.id } : null; }
    if (step.key === 'give') { const q = g.town.walkers.find((k) => k.who && k.doing === 'wait'); if (q) return { x: q.x, y: q.y - 12, top: q.y - 34, id: -2 }; }
    // To a bell one goes down the Well, not through the rock: its mouth first.
    if (step.key === 'well') { const m = this.mouth(true); if (m) return m; }
    let best: Guide['at'] = null;
    let cost = 1e9;
    const way = this.way(Math.floor(c0), Math.floor((p.foot - 1) / 16));
    const far = (c: number, r: number) => Math.abs(c - c0) + (r > r0 ? (r - r0) * (step.keeps ? 7 : 3) : (r0 - r) * 2) + (way[Math.max(0, Math.min(way.length - 1, Math.floor(c) - Math.floor(c0) + WAY))] ?? 0);
    const spot = (t: Placed): NonNullable<Guide['at']> => { const o = objOf(t.k); return { x: t.c * 16 + o.w * 8, y: (t.r + o.h - Math.min(o.h, 2) / 2) * 16, top: Math.max(t.r, t.r + o.h - 3) * 16, id: t.id }; };
    // What already lies on the ground is nearest of all.
    for (const d of g.drops) if (d.id === step.id && d.t > 0.9 && step.do !== 'use') { const k = far(d.x / 16, d.y / 16) - 6; if (k < cost) { cost = k; best = { x: d.x, y: d.y, top: d.y - 10, id: -1 }; } }
    if (best) return best;
    // A keepsake that already lies somewhere, on the ground or in what one dropped, comes before every chest.
    if (step.keeps) {
      const keep = (id: string): boolean => !!itemOf(id).keepsake;
      for (const d of g.drops) if (keep(d.id) && d.t > 0.9) { const k = far(d.x / 16, d.y / 16); if (k < cost) { cost = k; best = { x: d.x, y: d.y, top: d.y - 10, id: -1 }; } }
      for (const t of w.things.values()) if (t.k === 'satchel-lost' && t.bag?.some((q) => q && keep(q.id))) { const k = far(t.c, t.r + 1); if (k < cost) { cost = k; best = spot(t); } }
      if (best) return best;
    }
    const kinds = new Set(step.things?.filter((k) => !k.startsWith('#')) ?? []);
    const tags = step.things?.filter((k) => k.startsWith('#')).map((k) => k.slice(1)) ?? [];
    if (kinds.size || tags.length) for (const t of w.things.values()) {
      const o = objOf(t.k);
      if (!kinds.has(t.k) && !(o.station && kinds.has(o.station)) && !(tags.length && tags.some((q) => (q === 'shelf' ? !!o.shows : o.tags.includes(q))))) continue;
      if (o.tags.includes('cache') && (t.d?.open || t.k === 'urn')) continue;
      if (t.k === 'well-bell' && w.landings.some((l) => l.rung && Math.abs(l.c - t.c) < 14 && Math.abs(l.r - t.r) < 10)) continue;
      if (step.keeper && t.d?.keeper !== step.keeper) continue;
      if (step.keeps && !t.d?.keep) continue;
      if (step.holds && (!t.bag || o.tags.includes('lost') || !count(t.bag, step.holds) || !g.lit(t))) continue;
      if (t.d?.lock || (step.at && !g.lit(t))) continue;
      if (step.key === 'satchel' && (t.d?.rest || Number(t.d?.day ?? 0) < g.s.day - 1)) continue;
      if (step.key === 'room' && (o.tags.includes('lost') || !g.lit(t))) continue;
      const k = far(t.c + o.w / 2, t.r + o.h) * (this.at?.id === t.id ? 0.7 : 1);
      if (k < cost) { cost = k; best = spot(t); }
    }
    // What was left deep down in the Well is reached the way one came.
    if (step.key === 'satchel' && best && best.y / 16 > r0 + 12) { const m = this.mouth(); if (m && m.y <= best.y) return m; }
    const tiles = new Set(step.tiles ?? (tags.includes('cache') ? [T_BURIED] : []));
    let worst = Infinity, poor: Guide['at'] = null;
    // Close by first, and only then farther out.
    if (tiles.size) for (const [X, Y] of [[44, 30], [150, 60]] as const) {
      if (best && X > 44) break;
      if (X > 44 && this.wide.key === step.key && this.wide.t > 0) { best = this.wide.at; break; }
      for (let r = Math.max(2, Math.floor(r0) - Y); r < Math.min(w.rows - 2, r0 + Y); r++) for (let c = Math.max(4, Math.floor(c0) - X); c < Math.min(w.cols - 4, c0 + X); c++) {
        if (!tiles.has(w.get(c, r)) || g.rooms.some((q) => c >= q.c - 2 && c <= q.c + q.w + 1 && r >= q.r && r < q.r + q.h + 30)) continue;
        // Not under somebody's bench either.
        if (step.do === 'take' && r - w.top[c]! < 9 && [c - 1, c, c + 1].some((x) => { const t = w.any(x, w.top[x]! - 1); return t && !objOf(t.k).wild; })) continue;
        // Loose stones on the grass are easier than rock under it, and a rich seam is better than a crumb.
        let rich = 0;
        if (!kinds.size) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [1, 1], [-1, -1]] as const) if (tiles.has(w.get(c + i, r + j))) rich++;
        let k = (8 - rich + far(c + 0.5, r + 0.5) + (kinds.size ? 9 : 0)) * (this.at && this.at.id === 0 && Math.abs(this.at.x - c * 16 - 8) < 24 && Math.abs(this.at.y - r * 16 - 8) < 24 ? 0.7 : 1);
        // What lies under a ruin cannot be dug from inside it, for its floor is sealed, nor what something stands on: only when there is no other.
        if (k < cost && (g.hands.above(c, r) || w.sites.some((q) => q.kind !== 'well' && c >= q.c - 1 && c <= q.c + q.w && r >= q.r - 1 && r < q.r + q.h + 6))) { if (k < worst) { worst = k; poor = { x: c * 16 + 8, y: r * 16 + 8, top: r * 16, id: 0 }; } continue; }
        // Under water only when the dry is a good deal farther.
        if (k < cost && (w.wet(c, r - 1) > 3 || w.wet(c - 1, r) > 3 || w.wet(c + 1, r) > 3)) k += WET;
        if (k < cost) { cost = k; best = { x: c * 16 + 8, y: r * 16 + 8, top: r * 16, id: 0 }; }
      }
    }
    if (tiles.size && !(this.wide.key === step.key && this.wide.t > 0)) this.wide = { key: step.key, t: 5, at: best };
    // Nothing of it anywhere near: it lies deeper, and the way down is the Well.
    if (!best && step.tiles?.length) return this.mouth() ?? poor;
    return best;
  }
  /** The mouth of the Well; from its rim on always a little farther down the ladder, until the next landing is in sight. */
  private mouth(bell = false): Guide['at'] {
    const { w, me: p } = this.g;
    const z = w.sites.find((q) => q.kind === 'well');
    if (!z) return null;
    const mid = z.c + z.w / 2;
    const r = p.foot / 16;
    // On a landing one is in the Well already, however far its rooms reach.
    const here = w.landings.find((q) => Math.abs(q.r - r) < 11 && Math.abs(q.c - p.cx / 16) < 34);
    if (bell && here && !here.rung) return null;
    if (!here && Math.abs(p.cx / 16 - mid) > z.w / 2 + 11) return { x: mid * 16, y: (z.r + 1) * 16, top: (z.r - 1) * 16, id: 0 };
    const next = w.landings.find((q) => q.r > r + 3 && !(bell && q.rung));
    if (!next) return null;
    if (next.r - r < 11 && Math.abs(p.cx / 16 - mid) < z.w / 2 + 11) return { x: next.c * 16, y: next.r * 16, top: (next.r - 2) * 16, id: -3 };
    const rung = Math.floor(mid) - 1;
    for (let y = Math.max(z.r, Math.floor(r)); y < r + 7; y++) if (w.solid(rung, y)) {
      // A landing's floor lies across the ladder: past its edge it goes on.
      let gap = -1;
      for (let c = z.c + 2; c < z.c + z.w - 2; c++) if (!w.solid(c, y) && (gap < 0 || Math.abs(c - rung) < Math.abs(gap - rung))) gap = c;
      if (gap >= 0) return { x: gap * 16 + 8, y: y * 16 + 8, top: y * 16, id: 0 };
    }
    const down = Math.max(z.r + 5, Math.floor(r) + 7) * 16;
    return { x: rung * 16 + 8, y: down, top: down, id: 0 };
  }
  /** What walls, cliffs and water between here and there add to the way, column by column on both sides. */
  private way(c0: number, r0: number): Float32Array {
    const { w } = this.g;
    const out = new Float32Array(WAY * 2 + 1);
    for (const d of [-1, 1]) {
      let r = r0 + 1;
      let sum = 0;
      for (let i = 1; i <= WAY; i++) {
        const c = c0 + d * i;
        if (c < 2 || c > w.cols - 3) { sum += 99; out[WAY + d * i] = sum; continue; }
        let to = r;
        while (to > 4 && r - to < 12 && (w.solid(c, to - 1) || w.solid(c, to - 2))) to--;
        if (to === r) while (to < w.rows - 4 && to - r < 24 && !w.solid(c, to)) to++;
        // Two steps up are a jump; what is higher has to be dug or climbed, and what somebody built the more so.
        if (r - to > 2) sum += (r - to - 2) * 5; else if (to - r > 8) sum += (to - r - 8) * 1.5;
        if (w.wet(c, to - 1)) sum += 0.6;
        r = to;
        out[WAY + d * i] = sum;
      }
    }
    return out;
  }
  private fly(dt: number): void {
    const { g } = this;
    const q = this.spark;
    const h = g.hearthAt();
    const want = this.shows && this.at ? { x: this.at.x, y: this.at.top - 12 } : null;
    if (!want) { q.on = Math.max(0, q.on - dt * 2); if (h) { q.x += (h.x - q.x) * Math.min(1, dt * 3); q.y += (h.y - 12 - q.y) * Math.min(1, dt * 3); } return; }
    if (q.on <= 0) { q.x = h?.x ?? g.me.cx; q.y = (h?.y ?? g.me.cy) - 12; }
    q.on = Math.min(1, q.on + dt * 1.6);
    const k = Math.min(1, dt * 3.4);
    q.x += (want.x - q.x) * k;
    q.y += (want.y - q.y) * k;
  }
}
