/** One friend in the same Hearthwild, as this game knows them (T-180): where they are, how they stand, what they hold and wear. */
import { cleanLook, DEFAULT_LOOK } from '../../data/looks.ts';
import { PHYS } from '../../data/player.ts';
import type { MaterialId } from '../data/materials.ts';
import { MATERIALS } from '../data/materials.ts';
import { ITEMS } from '../data/items.ts';
import type { Figure, Wanderer } from '../player.ts';
import { HeroArt } from '../render/hero.ts';
import { num, obj, strings } from '../save.ts';
import { Clock, Track } from './track.ts';

const HOWS = ['arms', 'thrust', 'tool', 'aim'] as const;
/** What a friend is just now, one bit each. */
const LOST = 1, ABED = 2, SITS = 4, SAFE = 8, WINDOW = 16, HIDDEN = 32, HOME = 64;
/** What is told of oneself, about fifteen times a second. */
export interface Self { readonly p: Wanderer; readonly held: string; readonly ember: number; readonly hp: number; readonly max: number; readonly swings: number; readonly lost: boolean; readonly abed: boolean; readonly window: boolean; readonly hidden: boolean; readonly home: boolean }
const tenth = (n: number): number => Math.round(n * 10) / 10;
export function describe(q: Self, t: number): unknown[] {
  const { p } = q;
  const s = p.swing;
  const flags = (q.lost ? LOST : 0) | (q.abed ? ABED : 0) | (p.sitting ? SITS : 0) | (p.safe > 0 ? SAFE : 0) | (q.window ? WINDOW : 0) | (q.hidden ? HIDDEN : 0) | (q.home ? HOME : 0);
  return [Math.round(t), tenth(p.body.x), tenth(p.body.y), p.facing, p.anim.name, p.anim.frame, p.climb ?? 9, s ? [q.swings, HOWS.indexOf(s.how), s.item, Math.round(s.angle * 100) / 100, s.time] : 0, q.held, Math.round(q.ember * 100), q.hp, q.max, flags, p.line ? [Math.round(p.line.x), Math.round(p.line.y)] : 0];
}

export class Friend implements Figure {
  readonly slot: number;
  name: string;
  readonly art: HeroArt;
  readonly body = { x: 0, y: 0, w: 10, h: 22 };
  px = 0;
  py = 0;
  facing: 1 | -1 = 1;
  climb: number | null = null;
  sitting = false;
  anim = { name: 'idle', frame: 0 };
  swing: { t: number; time: number; how: (typeof HOWS)[number]; item: string; angle: number } | null = null;
  line: { x: number; y: number } | null = null;
  item = '';
  ember = 1;
  hp = 1;
  max = 1;
  lost = false;
  abed = false;
  safe = false;
  window = false;
  hidden = false;
  home = false;
  /** Whether anything has been heard of them yet: their game may still be opening. */
  here = false;
  /** Keepsakes of others in their bag, and how much further their light goes. */
  keeps: string[] = [];
  light = 0;
  /** Seconds in which they are not struck again: a blow is on its way to them. */
  struck = 0;
  readonly clock = new Clock();
  private readonly track = new Track();
  private swings = -1;
  private walkT = 0;
  constructor(slot: number, info: { name: string; look: unknown }, sheet: HTMLImageElement) {
    this.slot = slot;
    this.name = info.name;
    this.art = new HeroArt(sheet, cleanLook(info.look) ?? DEFAULT_LOOK);
    this.art.dress({ helm: null, cuirass: null, greaves: null });
  }
  get cx(): number { return this.body.x + 5; }
  get cy(): number { return this.body.y + 11; }
  get foot(): number { return this.body.y + 22; }
  /** Whether a creature would see them. */
  get seen(): boolean { return this.here && !this.lost && !this.window && !this.hidden && !this.abed; }
  /** What they wear, and whose keepsakes they carry. Told whenever it changes. */
  gear(raw: unknown): void {
    const q = obj(raw);
    const mat = (v: unknown): MaterialId | null => (typeof v === 'string' && v in MATERIALS ? (v as MaterialId) : null);
    const [helm, cuirass, greaves] = Array.isArray(q.w) ? q.w : [];
    this.art.dress({ helm: mat(helm), cuirass: mat(cuirass), greaves: mat(greaves) });
    this.keeps = strings(q.k, 40).filter((id) => ITEMS.get(id)?.keepsake);
    this.light = num(q.l, 0, 0, 8);
  }
  hear(raw: unknown, now: number): void {
    if (!Array.isArray(raw)) return;
    const [t, x, y, facing, name, frame, climb, swing, item, ember, hp, max, flags, line] = raw as unknown[];
    const at = num(t, NaN);
    if (!Number.isFinite(at) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    this.clock.heard(at, now);
    this.track.push(at, x as number, y as number);
    if (!this.here) { this.here = true; this.track.put(x as number, y as number); this.track.push(at, x as number, y as number); this.body.x = this.px = x as number; this.body.y = this.py = y as number; }
    this.facing = facing === -1 ? -1 : 1;
    const a = this.anim;
    const n = typeof name === 'string' ? name : 'idle';
    // A walk is walked here, by how far they get; anything else shows the picture it had there.
    if (n !== a.name || n !== 'walk') { if (n !== a.name) this.walkT = 0; a.name = n; a.frame = Math.floor(num(frame, 0, 0, 11)); }
    this.climb = climb === 9 ? null : num(climb, 0, -1, 1);
    if (Array.isArray(swing)) {
      const [no, how, what, angle, time] = swing as unknown[];
      if (no !== this.swings) { this.swings = num(no, 0); this.swing = { t: 0, time: num(time, 0.3, 0.05, 4), how: HOWS[num(how, 0, 0, 3)] ?? 'arms', item: typeof what === 'string' && ITEMS.has(what) ? what : '', angle: num(angle, 0) }; }
    }
    this.item = typeof item === 'string' && ITEMS.has(item) ? item : '';
    this.ember = num(ember, 100, 0, 100) / 100;
    this.hp = num(hp, 1, 0, 99);
    this.max = num(max, 1, 0.5, 99);
    const f = num(flags, 0);
    this.lost = !!(f & LOST);
    this.abed = !!(f & ABED);
    this.sitting = !!(f & SITS);
    this.safe = !!(f & SAFE);
    this.window = !!(f & WINDOW);
    this.hidden = !!(f & HIDDEN);
    this.home = !!(f & HOME);
    this.line = Array.isArray(line) ? { x: num(line[0], 0), y: num(line[1], 0) } : null;
  }
  /** Their feet at this height. */
  lift(y: number): void { const d = y - this.foot; this.body.y += d; if (Math.abs(this.py + d - this.body.y) > 14) this.py = this.body.y; }
  step(dt: number, now: number): void {
    const { body: b, anim: a } = this;
    this.px = b.x;
    this.py = b.y;
    this.struck = Math.max(0, this.struck - dt);
    if (!this.here) return;
    this.track.go(this.clock.shown(now));
    b.x = this.track.x;
    b.y = this.track.y;
    // Somewhere else altogether: nothing is drawn on the way.
    if (Math.hypot(b.x - this.px, b.y - this.py) > 40) { this.px = b.x; this.py = b.y; }
    if (a.name === 'walk') { this.walkT += (dt * Math.hypot(b.x - this.px, this.climb === null ? 0 : b.y - this.py)) / dt / PHYS.run; while (this.walkT > 0.0675) { this.walkT -= 0.0675; a.frame = (a.frame + 1) % 8; } }
    const s = this.swing;
    if (s) { s.t += dt; if (s.t >= s.time) this.swing = null; else if (a.name === 'attack') { const k = s.t / s.time; a.frame = k < 0.22 ? 0 : k < 0.5 ? 1 : k < 0.78 ? 2 : 3; } }
  }
}
