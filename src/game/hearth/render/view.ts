/**
 * The Hearthwild on the canvas (T-176). The air first; before it, on a sheet of its own, everything that stands in the
 * light, which is darkened there and laid over; and last what shines by itself. Every place is drawn from one of two
 * sets of pictures: as it is, inside the circles where somebody remembers it, and ashen everywhere else.
 */
import { itemOf, type Item } from '../data/items.ts';
import { objOf } from '../data/objects.ts';
import { ARMS } from '../data/balance.ts';
import { BUBBLES } from '../player.ts';
import { TILES, WALL_KIND } from '../data/tiles.ts';
import { anchor, dragCells } from '../rules/build.ts';
import { smoking } from '../rules/smoke.ts';
import { skyLight, type Blueprint } from '../state.ts';
import { RARE_LIGHT, rarityOf } from '../rules/origins.ts';
import { ribbonInk } from '../data/ribbons.ts';
import type { HearthGame } from '../game.ts';
import type { Foe } from '../foes.ts';
import type { Friend } from '../net/friend.ts';
import { Names } from '../../net/company.ts';
import type { Placed } from '../world.ts';
import { seasonOf, type SeasonId } from '../data/year.ts';
import { canvas, drawAt, drawItem, inkOf, SHEETS, type HearthArt, type Ink } from './art.ts';
import { Ground } from './ground.ts';
import { drawArc } from './hero.ts';
import { drawLesson, drawPointer, drawSpark, drawWants, type Hold } from './spark.ts';
import { primaryKey } from '../../engine/keybinds.ts';
import { drawHigh, drawNear, drawShine, windowsIn, type Air, type Window } from './life.ts';
import { Light, TONES, type Lamp } from './light.ts';
import { dressing } from './season.ts';
import { drawFall, Sky } from './sky.ts';
import { drawThing } from './things.ts';

const MOODS: Readonly<Record<string, readonly string[]>> = {
  glad: ['.#.#.', '#####', '#####', '.###.', '..#..'], fair: ['....#', '...##', '#.##.', '###..', '.#...'], dear: ['..#..', '..#..', '..#..', '.....', '..#..'], no: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  poor: ['.###.', '#...#', '#.#.#', '#...#', '.###.'], hush: ['.....', '.....', '#.#.#', '.....', '.....'], talk: ['.....', '#.#.#', '.....', '.....', '.....'],
};
const MOOD_INK: Readonly<Record<string, string>> = { glad: '#e0506a', fair: '#4f9a4a', dear: '#c8862a', no: '#b03a34', poor: '#7a6a5a', hush: '#5a4a58', talk: '#5a4a58' };
/** Figures three by five, for numbers over heads. */
const NUM: Readonly<Record<string, readonly string[]>> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'], '3': ['###', '..#', '.##', '..#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'], '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '###'], '+': ['...', '.#.', '###', '.#.', '...'],
};
/** A torch or a lantern is worth carrying lit. */
const glows = (it: Item): readonly [number, string] | null => { const o = it.object ? objOf(it.object) : null; return o?.light && o.on === 'torch' ? o.light : null; };
interface Rect { x: number; y: number; w: number; h: number }

export class View {
  readonly ground: Ground;
  readonly sky: Sky;
  readonly light: Light;
  /** 1 the eyes are shut. */
  fade = 1;
  private still = false;
  private fg = canvas(8, 8);
  private f: Ink = inkOf(this.fg);
  private mask = canvas(8, 8);
  private m: Ink = inkOf(this.mask);
  private readonly g: HearthGame;
  private readonly names: Names;
  private lightIn = 0;
  private lastFade = 0;
  private readonly rain = new Map<number, number>();
  private rainKey = 0;
  /** The pictures in this season's colours, the season they are for, and whoever is at work on the next. */
  private art: HearthArt;
  private worn: SeasonId | null = null;
  private tailor: { for: SeasonId; go: Generator<void, HearthArt> } | null = null;
  private smokes: ReadonlySet<number> = new Set();
  private smokeIn = 0;
  private windows: readonly Window[] = [];
  private windowsAt = '';
  /** Milliseconds the last picture took, for the tests. */
  cost = 0;
  constructor(g: HearthGame) { this.g = g; this.names = new Names(g.r.canvas); this.art = g.art; this.ground = new Ground(g.w, g.art); this.sky = new Sky(g.art); this.light = new Light(g.w); }
  stale(c: number, r: number): void { this.ground.stale(c, r); this.rain.delete(c); }
  staleThing(t: Placed): void { void t; }
  clear(): void { this.ground.clear(); }
  snap(): void { const c = Math.max(0, Math.min(this.g.w.cols - 1, Math.floor(this.g.me.cx / 16))); this.sky.jump(this.g.w.land[c]!); this.lightIn = 0; }
  size(): void { const { w, h } = this.g.r; for (const c of [this.fg, this.mask]) { c.width = w; c.height = h; } this.f = inkOf(this.fg); this.m = inkOf(this.mask); this.lightIn = 0; this.snap(); }

  /** Changes the land's clothes when the season has turned: at once when a world opens, else a piece a frame. */
  private dress(): void {
    const want = seasonOf(this.g.s.day).id;
    if (want !== this.worn && this.tailor?.for !== want) this.tailor = { for: want, go: dressing(this.g.art, want) };
    const { tailor } = this;
    if (!tailor) return;
    let q = tailor.go.next();
    if (!this.worn) while (!q.done) q = tailor.go.next();
    if (!q.done) return;
    const first = !this.worn;
    this.art = q.value;
    this.worn = tailor.for;
    this.tailor = null;
    this.ground.wear(this.art, this.worn === 'white');
    this.sky.wear(this.worn, first);
  }
  draw(alpha: number): void {
    const t0 = performance.now();
    this.dress();
    const { g } = this;
    const { r, me: p, w, s, mem } = g;
    const o = r.ctx;
    const vw = r.w;
    const vh = r.h;
    const still = document.documentElement.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.still = still;
    const shake = g.feel.offset(g.t);
    const lerp = (a: number, b: number) => a + (b - a) * alpha;
    const camX = Math.round(lerp(g.cam.px, g.cam.x) + shake[0]);
    const camY = Math.round(lerp(g.cam.py, g.cam.y) + shake[1]);
    const t = g.t;
    const hour = g.hour;
    const weather = g.weather;
    const dt = Math.min(0.05, this.lastFade ? (t0 - this.lastFade) / 1000 : 0.016);
    this.lastFade = t0;
    if (this.fade > 0 && !g.sleeping) this.fade = Math.max(0, this.fade - dt * 1.6);
    const px = lerp(p.px, p.body.x) + p.body.w / 2;
    const foot = lerp(p.py, p.body.y) + p.body.h;
    const c0 = Math.max(0, Math.min(w.cols - 1, Math.floor((camX + vw / 2) / 16)));
    this.sky.step(w.land[c0]!, dt);

    // Where the land is remembered: the circles in view, and the small one the ember carries.
    const rings: { x: number; y: number; r: number; id: number; hearth: boolean; own: boolean }[] = [];
    let all = mem.whole;
    if (!all) {
      for (const l of mem.lit) {
        const x = l.c * 16 - camX;
        const y = l.r * 16 - camY;
        const R = mem.reachOf(l) * 16;
        if (R < 4 || x + R + 90 < 0 || x - R - 90 > vw || y + R + 90 < 0 || y - R - 90 > vh) continue;
        rings.push({ x, y, r: R, id: l.id, hearth: l.hearth, own: false });
        const far = Math.max(Math.hypot(x, y * 1.12), Math.hypot(vw - x, y * 1.12), Math.hypot(x, (vh - y) * 1.12), Math.hypot(vw - x, (vh - y) * 1.12));
        if (far < R - 96) all = true;
      }
      if (!all) { const share = s.me.ember / g.q.most; rings.push({ x: px - camX, y: foot - 14 - camY, r: g.lost ? 0 : share <= 0 ? 10 : 30 + 58 * Math.min(1, share * 1.15), id: 7, hearth: false, own: true }); }
      if (!all) for (const q of g.company?.friends.values() ?? []) {
        const x = lerp(q.px, q.body.x) + 5 - camX;
        const y = lerp(q.py, q.body.y) + 8 - camY;
        if (q.here && !q.lost && x > -100 && x < vw + 100 && y > -100 && y < vh + 100) rings.push({ x, y, r: q.ember <= 0 ? 10 : 30 + 58 * Math.min(1, q.ember * 1.15), id: 8 + q.slot, hearth: false, own: true });
      }
    }
    let high = 9999;
    let sum = 0;
    let n = 0;
    for (let c = Math.floor(camX / 16) - 4; c <= Math.floor((camX + vw) / 16) + 4; c += 2) { const k = Math.max(0, Math.min(w.cols - 1, c)); const q = w.top[k]!; high = Math.min(high, q); sum += q; n++; }
    const horizon = (sum / n) * 16 - camY;
    const under = camY > (high + 42) * 16;
    const list = this.inView(camX, camY, vw, vh);
    const open = (x: number, y: number) => y < this.roof(Math.floor(x / 16)) * 16;

    // The outline of the light, traced once a frame for the three things that are cut to it.
    const lit = all ? null : this.path(rings, t, still);

    // Air.
    if (under) { o.fillStyle = '#05040a'; o.fillRect(0, 0, vw, vh); } else if (all) this.sky.draw(o, vw, vh, camX, horizon, hour, t, weather, false);
    else { this.sky.draw(o, vw, vh, camX, horizon, hour, t, weather, true); o.save(); o.clip(lit!); this.sky.draw(o, vw, vh, camX, horizon, hour, t, weather, false); o.restore(); }

    if (this.smokeIn-- <= 0) { this.smokeIn = 90; this.smokes = smoking(w); }
    const here = `${camX >> 6},${camY >> 6},${this.smokeIn >> 4}`;
    if (here !== this.windowsAt) { this.windowsAt = here; this.windows = under ? [] : windowsIn(w, Math.floor(camX / 16) - 9, Math.max(1, Math.floor(camY / 16) - 10), Math.ceil((camX + vw) / 16) + 9, Math.ceil((camY + vh) / 16) + 4); }
    const air: Air = { windows: this.windows, w, camX, camY, vw, vh, t, hour, day: skyLight(hour), weather, season: this.worn ?? 'high', still, under, roof: (c) => this.roof(c), lit: (x, y) => all || mem.has(Math.floor(x / 16), Math.floor(y / 16)), bright: (c, r) => this.light.at(c, r) };
    drawHigh(o, air);

    // What stands in the light.
    const f = this.f;
    f.clearRect(0, 0, vw, vh);
    const full: Rect = { x: 0, y: 0, w: vw, h: vh };
    if (all) this.pass(f, list, camX, camY, full, t, false, still);
    else {
      // What stands well inside the light is only drawn in its colours.
      const inside = (q: Placed) => { const k = objOf(q.k); const x = (q.c + k.w / 2) * 16 - camX; const y = (q.r + k.h / 2) * 16 - camY; const half = Math.max(k.w, k.h) * 8 + (q.k.startsWith('tree-') ? 90 : 34); return rings.some((z) => !z.own && Math.hypot(x - z.x, (y - z.y) * 1.12) + half * 1.12 < z.r - 20); };
      this.pass(f, list.filter((q) => !inside(q)), camX, camY, full, t, true, still);
      let a = vw; let b = vh; let c = 0; let d = 0;
      for (const q of rings) { a = Math.min(a, q.x - q.r - 70); b = Math.min(b, q.y - q.r - 70); c = Math.max(c, q.x + q.r + 70); d = Math.max(d, q.y + q.r + 70); }
      const box: Rect = { x: Math.max(0, Math.floor(a)), y: Math.max(0, Math.floor(b)), w: 0, h: 0 };
      box.w = Math.min(vw, Math.ceil(c)) - box.x;
      box.h = Math.min(vh, Math.ceil(d)) - box.y;
      if (box.w > 0 && box.h > 0) { f.save(); f.clip(lit!); f.clearRect(box.x, box.y, box.w, box.h); this.pass(f, list.filter((q) => { const k = objOf(q.k); return (q.c + k.w + 2) * 16 - camX > box.x && (q.c - 2) * 16 - camX < box.x + box.w && (q.r + k.h + 1) * 16 - camY > box.y && (q.r - 3) * 16 - camY < box.y + box.h; }), camX, camY, box, t, false, still); f.restore(); }
    }
    drawNear(f, air, list, this.smokes);
    this.engines(f, camX, camY, vw, t, lerp, still);
    for (const d of g.drops) { if (d.x < camX - 20 || d.x > camX + vw + 20) continue; const y = lerp(d.py, d.y) - 14 + (still ? 0 : Math.round(Math.sin(t * 3 + d.x) * 1)); drawItem(f, g.art, d.id, lerp(d.px, d.x) - 8 - camX, y - camY); }
    for (const q of g.town.walkers) {
      const wx = lerp(q.px, q.x) - camX;
      const wy = lerp(q.py, q.y) - camY + 1 - (q.air ?? 0);
      if (wx < -90 || wx > vw + 90) continue;
      f.globalAlpha = Math.max(0, Math.min(1, q.fade)) * (q.pale ? 0.62 + (still ? 0 : 0.1 * Math.sin(t * 1.7 + q.id)) : q.lost ? 0.94 : 1);
      if (q.beast) {
        const pose = `${q.beast}.${g.town.frame(q)}`;
        drawAt(f, g.art.foes, SHEETS.foes, pose, wx, wy, q.dir < 0);
        f.globalAlpha = 1;
        continue;
      }
      const name = `${q.look}.${q.lost || q.pale ? 'lost.' : ''}${g.town.frame(q)}`;
      if (q.cart) drawAt(f, g.art.things.as, SHEETS.things, 'handcart', wx - q.dir * 30 - 16, wy - 33, q.dir < 0, 32);
      if (q.kind === 'passer') { drawAt(f, g.art.folk, SHEETS.folk, name, wx, wy, q.dir < 0); if (q.lamp) hang(f, wx + q.dir * 7, wy - 15); f.globalAlpha = 1; continue; }
      if (q.kind === 'trader') drawAt(f, g.art.things.as, SHEETS.things, 'handcart', lerp(q.px, q.x) - camX - q.dir * 34 - 16, lerp(q.py, q.y) - 32 - camY, q.dir < 0, 32);
      drawAt(f, g.art.folk, SHEETS.folk, name, lerp(q.px, q.x) - camX, lerp(q.py, q.y) - camY + 1, q.dir < 0);
      f.globalAlpha = 1;
    }
    for (const b of g.herd.list) { const x = lerp(b.px, b.body.x) + b.body.w / 2 - camX; if (x > -40 && x < vw + 40) drawAt(f, g.art.foes, SHEETS.foes, g.herd.frame(b), x, lerp(b.py, b.body.y) + b.body.h - camY + 1, b.dir < 0); }
    for (const q of g.wild.foes) this.foe(f, q, camX, camY, lerp);
    const friends: { q: Friend; x: number; y: number }[] = [];
    for (const q of g.company?.friends.values() ?? []) { const x = lerp(q.px, q.body.x) + 5 - camX; const y = lerp(q.py, q.body.y) + 22 - camY; if (q.here && x > -60 && x < vw + 60 && y > -20 && y < vh + 80) friends.push({ q, x, y }); }
    for (const { q, x, y } of friends) this.friend(f, q, x, y, t, still);
    this.wanderer(f, px - camX, foot - camY, t, still);
    this.water(f, camX, camY, vw, vh, t, still, !all);
    if (!all) { f.save(); f.clip(lit!); this.water(f, camX, camY, vw, vh, t, still, false, true); f.restore(); }
    // The water lies over whoever is in it, and yet one has to see where one is.
    for (const { q, x, y } of friends) if (w.wet(Math.floor(q.cx / 16), Math.floor(q.cy / 16))) q.art.frame(f, `hero.${q.anim.name}.${q.anim.frame}`, x, y, q.facing < 0, 0.6);
    if (p.wet > 0.2) g.hero.frame(f, `hero.${p.anim.name}.${p.anim.frame}`, px - camX, foot - camY, p.facing < 0, 0.6);
    if (weather.fall && !under) drawFall(f, vw, vh, camX, camY, t, weather, !all && !g.home, open);

    // The dark.
    if (this.lightIn-- <= 0) {
      this.lightIn = 2;
      const flash = weather.id === 'storm' && !still && Math.sin(t * 0.7) * Math.sin(t * 2.3) > 0.985 ? 0.6 : 0;
      const day = skyLight(hour) * (1 - g.events.gloom * 0.8);
      const l = Math.min(1, Math.max(0.27, day * (1 - weather.dim * 0.42)) + flash);
      const cold = Math.max(0, 1 - day * 1.5);
      this.light.read(camX, camY, vw, vh, [l * (1 - cold * 0.3), l * (1 - cold * 0.14), Math.min(1, l * (1 + cold * 0.34))], this.lamps(px, foot), t, still);
    }
    this.m.globalCompositeOperation = 'copy';
    this.m.drawImage(this.fg, 0, 0);
    this.light.draw(f, camX, camY);
    f.globalCompositeOperation = 'destination-in';
    f.drawImage(this.mask, 0, 0);
    f.globalCompositeOperation = 'source-over';
    o.drawImage(this.fg, 0, 0);

    // What shines by itself.
    if (!all) this.seam(o, rings, t, still, vw, vh);
    this.glow(o, list, camX, camY, t, still);
    o.globalCompositeOperation = 'lighter';
    drawShine(o, air, list, halo);
    // What is rare stands in a little light of its own until somebody picks it up.
    for (const d of g.drops) {
      const n = rarityOf(d.id);
      if (n < 3 || d.x < camX - 20 || d.x > camX + vw + 20) continue;
      const x = Math.round(lerp(d.px, d.x) - camX);
      const y = Math.round(lerp(d.py, d.y) - camY);
      o.fillStyle = RARE_LIGHT[n]!;
      for (let i = 0; i < 6; i++) { o.globalAlpha = (0.2 - i * 0.03) * (still ? 1 : 0.8 + 0.2 * Math.sin(t * 2.4 + d.x)); o.fillRect(x - 3 + (i >> 1), y - 14 - i * 7, 6 - (i >> 1) * 2, 7); }
      o.globalAlpha = 1;
    }
    o.globalCompositeOperation = 'source-over';
    this.shots(o, camX, camY, t);
    for (const { q, x, y } of friends) {
      if (!q.lost) { const l = q.art.lamp(q); q.art.lantern(o, x - q.cx + l.x, y - q.foot + l.y, q.ember, t, still); }
      if (q.swing?.how === 'arms' && q.swing.item) this.arc(o, q.swing, x, y - 14, q.facing);
    }
    if (!g.lost) { const q = g.hero.lamp(p); g.hero.lantern(o, px - p.cx + q.x - camX, foot - p.foot + q.y - camY, s.me.ember / g.q.most, t, still); }
    if (g.wild.star) this.star(o, g.wild.star.x - camX, g.wild.star.y - camY);
    g.fx.draw(o, camX, camY, t);
    this.hand(o, camX, camY, t, px, foot);
    this.over(o, camX, camY, t, lerp);
    this.names.show(friends.map(({ q, x, y }) => ({ slot: q.slot, name: q.name, health: q.hp / q.max, x, y: Math.round(y) - 42 })), 1 - this.fade);
    this.breath(o, px - camX, foot - 46 - camY);
    this.lead(o, camX, camY, t, px, foot);
    this.ground.ahead(camX, camY, vw, vh, !all);
    const k = this.fade;
    if (k > 0) { o.fillStyle = `rgba(6,3,8,${k * k * (3 - 2 * k)})`; o.fillRect(0, 0, vw, vh); }
    if (s.me.ember / g.q.most < 0.25 && !g.home && mem.lit.length) this.edge(o, vw, vh, (0.25 - s.me.ember / g.q.most) * 4);
    this.cost = performance.now() - t0;
  }
  private inView(camX: number, camY: number, vw: number, vh: number): Placed[] {
    const out: Placed[] = [];
    const a = camX / 16 - 7;
    const b = (camX + vw) / 16 + 4;
    const c = camY / 16 - 9;
    const d = (camY + vh) / 16 + 4;
    for (const t of this.g.w.things.values()) if (t.c > a && t.c < b && t.r > c && t.r < d) out.push(t);
    return out;
  }
  /** Row of the first roof or ground in a column, for the rain. */
  private roof(c: number): number {
    const { w } = this.g;
    if (c < 0 || c >= w.cols) return 999;
    if (this.rainKey !== w.cols) { this.rain.clear(); this.rainKey = w.cols; }
    let q = this.rain.get(c);
    if (q === undefined) { q = 4; while (q < w.rows && !w.solid(c, q) && WALL_KIND[w.back(c, q)]! < 2) q++; if (this.rain.size > 900) this.rain.clear(); this.rain.set(c, q); }
    return q;
  }
  /** The outline of everything remembered, in steps of four like something burnt. */
  private path(rings: readonly { x: number; y: number; r: number; id: number; own: boolean }[], t: number, still: boolean): Path2D {
    const { mem } = this.g;
    const o = new Path2D();
    for (const q of rings) {
      if (q.r <= 0) continue;
      const n = q.own ? 72 : Math.min(720, Math.max(90, Math.round(q.r / 2)));
      for (let i = 0; i <= n; i++) {
        const an = (i / n) * Math.PI * 2 - Math.PI;
        const e = mem.edge[(Math.floor((i % n) / n * 255.99) + q.id * 37) & 511]!;
        const R = q.own ? q.r + e * 1.6 + (still ? 0 : Math.sin(t * 2 + i * 0.7) * 1.5) : q.r + e * 16 * Math.min(1, q.r / 320);
        const x = Math.round((q.x + Math.cos(an) * R) / 2) * 2;
        const y = Math.round((q.y + (Math.sin(an) * R) / (q.own ? 1 : 1.12)) / 2) * 2;
        if (i) o.lineTo(x, y); else o.moveTo(x, y);
      }
      o.closePath();
    }
    return o;
  }
  /** The place where the two meet: it smoulders. */
  private seam(o: Ink, rings: readonly { x: number; y: number; r: number; id: number; own: boolean }[], t: number, still: boolean, vw: number, vh: number): void {
    const { mem } = this.g;
    for (const q of rings) {
      if (q.r <= 0) continue;
      const n = Math.max(24, Math.round(q.r / (q.own ? 4 : 2.6)));
      for (let i = 0; i < n; i++) {
        const an = (i / n) * Math.PI * 2 - Math.PI;
        const e = mem.edge[(Math.floor((i / n) * 255.99) + q.id * 37) & 511]!;
        const R = q.own ? q.r + e * 1.6 : q.r + e * 16 * Math.min(1, q.r / 320);
        const x = q.x + Math.cos(an) * R;
        const y = q.y + (Math.sin(an) * R) / (q.own ? 1 : 1.12);
        if (x < -4 || y < -4 || x > vw + 4 || y > vh + 4) continue;
        if (!q.own && rings.some((k) => k !== q && !k.own && Math.hypot(x - k.x, (y - k.y) * 1.12) < k.r - 40)) continue;
        const b = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * (1.6 + (i % 5) * 0.4) + i * 1.9);
        o.globalAlpha = (q.own ? 0.16 : 0.4) + b * (q.own ? 0.18 : 0.45);
        o.fillStyle = i % 3 === 0 ? '#ffe2a0' : i % 3 === 1 ? '#ff9a4a' : '#c4582c';
        const z = b > 0.75 && !q.own ? 2 : 1;
        o.fillRect(Math.round(x), Math.round(y - (still ? 0 : ((t * 7 + i * 3.7) % 5) * (q.own ? 0.4 : 1))), z, z);
      }
    }
    o.globalAlpha = 1;
  }
  private pass(f: Ink, list: readonly Placed[], camX: number, camY: number, b: Rect, t: number, ash: boolean, still: boolean): void {
    const { g, art } = this;
    const { wind } = g.weather;
    const sway = (q: Placed) => (g.shaken?.id === q.id ? Math.round(Math.sin(g.shaken.t * 70) * 1.6) : 0);
    // Behind the ground: trees, and chimneys, whose feet a sloping roof hides.
    const behind = (q: Placed) => q.k.startsWith('tree-') || q.k.endsWith('chimney');
    for (const q of list) if (behind(q)) drawThing(f, art, q, camX, camY, t, ash, still, sway(q), wind);
    f.translate(b.x, b.y);
    this.ground.draw(f, camX + b.x, camY + b.y, b.w, b.h, ash);
    f.translate(-b.x, -b.y);
    for (const q of list) if (!behind(q) && objOf(q.k).layer === 0) drawThing(f, art, q, camX, camY, t, ash, still, sway(q));
    for (const q of list) if (!behind(q) && objOf(q.k).layer === 1) drawThing(f, art, q, camX, camY, t, ash, still, sway(q));
  }
  private water(f: Ink, camX: number, camY: number, vw: number, vh: number, t: number, still: boolean, ash: boolean, over = false): void {
    const { w } = this.g;
    const c0 = Math.max(0, Math.floor(camX / 16));
    const c1 = Math.min(w.cols - 1, Math.floor((camX + vw) / 16));
    const r0 = Math.max(0, Math.floor(camY / 16));
    const r1 = Math.min(w.rows - 1, Math.floor((camY + vh) / 16));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const n = w.water[r * w.cols + c]!;
      if (!n) continue;
      const above = r > 0 && w.water[(r - 1) * w.cols + c]! > 0;
      const h = above ? 16 : Math.max(2, n * 2 - 1);
      const x = c * 16 - camX;
      const y = r * 16 + 16 - h - camY;
      const lit = !ash;
      const tone = lit ? WATERS[r < w.top[c]! + 9 ? w.land[c]! : 0] ?? WATERS[0]! : WATERS[9]!;
      f.fillStyle = over ? tone[0] : tone[1];
      f.fillRect(x, y, 16, h);
      f.fillStyle = tone[2];
      f.fillRect(x, y + (h >> 1), 16, h - (h >> 1));
      if (!above) {
        f.fillStyle = tone[3];
        for (let i = 0; i < 16; i += 2) { const k = still ? 0 : Math.round(Math.sin(t * 2.1 + (c * 16 + i) * 0.23) * 0.9); f.globalAlpha = 0.85; f.fillRect(x + i, y + k, 2, 1); f.globalAlpha = 0.3; f.fillRect(x + i, y + k + 1, 2, 1); }
        f.globalAlpha = 1;
      } else if ((c * 7 + r * 3) % 5 === 0) { f.fillStyle = lit ? 'rgba(170,226,238,.22)' : 'rgba(210,212,222,.2)'; f.fillRect(x + 3 + Math.round(still ? 0 : Math.sin(t + c) * 2), y + 6, 6, 1); }
    }
  }
  private foe(f: Ink, q: Foe, camX: number, camY: number, lerp: (a: number, b: number) => number): void {
    const x = lerp(q.px, q.body.x) + q.body.w / 2 - camX;
    const y = lerp(q.py, q.body.y) + q.body.h - camY;
    const name = `${q.k.id}.${q.frame()}`;
    if (q.st === 'die') f.globalAlpha = Math.max(0, 1 - q.t / (q.keeper ? 1.6 : 0.6));
    // The small lives of the land are as forgotten as the grass, until somebody's light comes by.
    if (q.beast && !this.g.mem.has(Math.floor(q.x / 16), Math.floor(q.y / 16))) this.grey(f, name, x, y + 1, q.dir < 0);
    else drawAt(f, this.g.art.foes, SHEETS.foes, name, x, y + 1, q.dir < 0);
    f.globalAlpha = 1;
    if (q.flash > 0) this.stamp(f, name, x, y + 1, q.dir < 0, '#fff4e0', 0.8);
    else if (q.slow > 1) this.stamp(f, name, x, y + 1, q.dir < 0, '#7ac8f0', 0.35);
  }
  private readonly blot = canvas(96, 96);
  /** A small life outside the light: its picture with the colour gone out of it. */
  private grey(f: Ink, name: string, x: number, y: number, flip: boolean): void {
    const at = SHEETS.foes.at[name];
    if (!at) return;
    const [sx, sy, w, h, ox, oy] = at;
    if (w > this.blot.width || h > this.blot.height) { this.blot.width = Math.max(w, this.blot.width); this.blot.height = Math.max(h, this.blot.height); }
    const b = inkOf(this.blot);
    b.globalCompositeOperation = 'copy';
    b.drawImage(this.g.art.foes, sx, sy, w, h, 0, 0, w, h);
    b.globalCompositeOperation = 'saturation';
    b.fillStyle = '#8a8a90';
    b.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'destination-in';
    b.drawImage(this.g.art.foes, sx, sy, w, h, 0, 0, w, h);
    b.globalCompositeOperation = 'source-over';
    const X = Math.round(x);
    const Y = Math.round(y) - oy;
    if (flip) { f.save(); f.translate(X * 2, 0); f.scale(-1, 1); f.drawImage(this.blot, 0, 0, w, h, X - ox, Y, w, h); f.restore(); } else f.drawImage(this.blot, 0, 0, w, h, X - ox, Y, w, h);
  }
  private stamp(f: Ink, name: string, x: number, y: number, flip: boolean, color: string, a: number): void {
    const at = SHEETS.foes.at[name];
    if (!at) return;
    const [sx, sy, w, h, ox, oy] = at;
    if (w > this.blot.width || h > this.blot.height) { this.blot.width = Math.max(w, this.blot.width); this.blot.height = Math.max(h, this.blot.height); }
    const b = inkOf(this.blot);
    b.globalCompositeOperation = 'copy';
    b.drawImage(this.g.art.foes, sx, sy, w, h, 0, 0, w, h);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = color;
    b.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'source-over';
    f.globalAlpha = a;
    const X = Math.round(x);
    const Y = Math.round(y) - oy;
    if (flip) { f.save(); f.translate(X * 2, 0); f.scale(-1, 1); f.drawImage(this.blot, 0, 0, w, h, X - ox, Y, w, h); f.restore(); } else f.drawImage(this.blot, 0, 0, w, h, X - ox, Y, w, h);
    f.globalAlpha = 1;
  }
  private wanderer(f: Ink, x: number, y: number, t: number, still: boolean): void {
    const { g } = this;
    const { me: p, hero, hands } = g;
    for (const q of p.ghosts) hero.frame(f, q.key, q.x - (p.cx - x), q.y - (p.foot - y), q.flip, Math.max(0.02, q.life * 2.2), true);
    const alpha = g.veil > 0 ? 0.35 : p.safe > 0 && !g.lost && !still && Math.floor(t * 18) % 2 ? 0.55 : 1;
    const key = `hero.${p.anim.name}.${p.anim.frame}`;
    if (p.line) { f.strokeStyle = '#8a6a48'; f.lineWidth = 1; f.beginPath(); f.moveTo(x, y - 14); f.lineTo(p.line.x - (p.cx - x), p.line.y - (p.foot - y)); f.stroke(); }
    const id = p.swing?.item ?? (hands.build ? null : hands.item?.id ?? null);
    const it = id ? itemOf(id) : null;
    const shows = it && (it.arms || it.tool || glows(it)) && !g.lost && !p.sitting;
    if (shows && p.swing?.how !== 'arms') hero.held(f, g.art, p, id!, x, y);
    hero.frame(f, key, x, y, p.facing < 0, alpha);
    if (shows && p.swing?.how === 'arms') hero.held(f, g.art, p, id!, x, y);
    const c = hands.cast;
    if (c) { const X = c.x - (p.cx - x); const Y = c.y - (p.foot - y); f.strokeStyle = 'rgba(232,226,208,.7)'; f.lineWidth = 1; f.beginPath(); f.moveTo(x + p.facing * 16, y - 24); f.quadraticCurveTo((x + X) / 2, Math.max(y - 20, Y) - 4, X, Y); f.stroke(); f.fillStyle = '#d83a3a'; f.fillRect(Math.round(X) - 1, Math.round(Y + (c.hooked ? Math.sin(t * 40) * 2 : Math.sin(t * 3))) - 2, 3, 2); f.fillStyle = '#fff3dd'; f.fillRect(Math.round(X) - 1, Math.round(Y), 3, 2); }
  }
  /** A friend, as their own game says they stand. */
  private friend(f: Ink, q: Friend, x: number, y: number, t: number, still: boolean): void {
    if (q.line) { f.strokeStyle = '#8a6a48'; f.lineWidth = 1; f.beginPath(); f.moveTo(x, y - 14); f.lineTo(q.line.x - (q.cx - x), q.line.y - (q.foot - y)); f.stroke(); }
    const id = q.swing?.item || q.item;
    const it = id ? itemOf(id) : null;
    const shows = it && (it.arms || it.tool || glows(it)) && !q.lost && !q.sitting;
    if (shows && q.swing?.how !== 'arms') q.art.held(f, this.g.art, q, id, x, y);
    q.art.frame(f, `hero.${q.anim.name}.${q.anim.frame}`, x, y, q.facing < 0, q.hidden ? 0.35 : q.safe && !q.lost && !still && Math.floor(t * 18) % 2 ? 0.55 : 1);
    if (shows && q.swing?.how === 'arms') q.art.held(f, this.g.art, q, id, x, y);
  }
  /** The arc a blade leaves in the air. */
  private arc(o: Ink, s: { readonly t: number; readonly time: number; readonly item: string }, x: number, y: number, f: number): void { const it = itemOf(s.item); const k = ARMS[it.arms?.kind ?? 'sword'] ?? ARMS.sword!; if (!k.shoots) drawArc(o, x, y, f, k.reach + 4, k.high, s.t / s.time, it.arms ? METAL[it.mat ?? ''] ?? '#d8dbe4' : '#d8dbe4'); }
  private lamps(px: number, foot: number): Lamp[] {
    const { g } = this;
    const list: Lamp[] = [];
    const share = g.s.me.ember / g.q.most;
    if (!g.lost) list.push({ x: px, y: foot - 14, r: (g.home ? 6.5 : 4.4 + 5.6 * Math.min(1, share * 1.3)) + g.q.light, tone: TONES.warm! });
    const it = g.hands.item;
    const lamp = it && glows(it);
    if (lamp) list.push({ x: px + g.me.facing * 8, y: foot - 16, r: Math.min(11, lamp[0]), tone: TONES[lamp[1]]! });
    for (const q of g.company?.friends.values() ?? []) {
      if (!q.here || q.lost) continue;
      list.push({ x: q.cx, y: q.foot - 14, r: (q.home ? 6.5 : 4.4 + 5.6 * Math.min(1, q.ember * 1.3)) + q.light, tone: TONES.warm! });
      const l = q.item ? glows(itemOf(q.item)) : null;
      if (l) list.push({ x: q.cx + q.facing * 8, y: q.foot - 16, r: Math.min(11, l[0]), tone: TONES[l[1]]! });
    }
    for (const q of g.wild.foes) if (q.k.glow && !q.beast) list.push({ x: q.x, y: q.y, r: q.keeper ? 13 : 3.4, tone: tint(q.k.glow) });
    for (const q of g.wild.shots) list.push({ x: q.x, y: q.y, r: 4, tone: tint(q.color || '#ffffff') });
    for (const q of g.town.walkers) if (q.kind === 'guest') list.push({ x: q.x, y: q.y - 14, r: 3, tone: TONES.cold! }); else if (q.lamp && q.fade > 0.3) list.push({ x: q.x + q.dir * 7, y: q.y - 12, r: q.pale ? 5 : 6.5, tone: q.warm || !q.pale ? TONES.warm! : TONES.cold! }); else if (q.warm && q.fade > 0.3) list.push({ x: q.x, y: q.y - 12, r: 5, tone: TONES.warm! });
    if (g.events.feast) for (const [x, y, c] of this.garland()) if ((x | 0) % 3 === 0) list.push({ x, y, r: 4.4, tone: tint(c) });
    if (g.wild.star) list.push({ x: g.wild.star.x, y: g.wild.star.y, r: 15, tone: [1, 0.95, 0.8] });
    return list;
  }
  /** Where the feast's lamps hang: out from the Hearth to both sides, in two bows. */
  private garland(): [number, number, string][] {
    const h = this.g.hearthAt();
    if (!h) return [];
    const c = this.g.events.lamps;
    const out: [number, number, string][] = [];
    for (const d of [-1, 1]) for (let i = 1; i <= 7; i++) { const k = i / 7; out.push([Math.round(h.x + d * k * 96), Math.round(h.y - 62 + Math.sin(k * Math.PI) * 17 + k * 6), c[(i + (d > 0 ? 1 : 0)) % c.length]!]); }
    return out;
  }
  /** Lift platforms, the ropes between posts, whoever hangs from one, the feast's garlands, and ribbons where they are tied. */
  private engines(f: Ink, camX: number, camY: number, vw: number, t: number, lerp: (a: number, b: number) => number, still: boolean): void {
    const { g } = this;
    for (const q of g.mech.ropes) {
      const a = g.mech.at(q, 0);
      const b = g.mech.at(q, 1);
      if (b.x < camX - 10 || a.x > camX + vw + 10) continue;
      const n = Math.ceil(b.x - a.x);
      const sway = still ? 0 : Math.sin(t * 1.3 + a.x) * 0.8;
      for (let i = 0; i <= n; i++) { const x = Math.round(a.x + i - camX); if (x < -1 || x > vw) continue; const p = g.mech.at(q, i / n); const y = Math.round(p.y + sway * Math.sin((i / n) * Math.PI) - camY); f.fillStyle = '#1d130c'; f.fillRect(x, y - 1, 1, 3); f.fillStyle = i % 3 ? '#b08c38' : '#e6cb7c'; f.fillRect(x, y, 1, 1); }
    }
    for (const q of g.mech.cars) {
      const x = q.t.c * 16 - camX;
      if (x < -40 || x > vw + 10) continue;
      const y = Math.round(lerp(q.py, q.y) - camY);
      const top = q.t.r * 16 + 30 - camY;
      for (const c of [2, 29]) { f.fillStyle = '#1d130c'; f.fillRect(x + c - 1, top, 3, y - top); for (let k = top; k < y; k++) { f.fillStyle = (k + Math.round(q.y)) % 3 ? '#a5823a' : '#e0c478'; f.fillRect(x + c, k, 1, 1); } }
      f.fillStyle = '#0f0906'; f.fillRect(x - 1, y - 1, 34, 7);
      f.fillStyle = '#82573a'; f.fillRect(x, y, 32, 3); f.fillStyle = '#c79e74'; f.fillRect(x, y, 32, 1); f.fillStyle = '#4c2f1d'; f.fillRect(x, y + 3, 32, 2);
      f.fillStyle = '#352014'; for (let k = 5; k < 32; k += 6) f.fillRect(x + k, y, 1, 3);
      f.fillStyle = '#8c8c98'; for (const k of [1, 28]) { f.fillRect(x + k, y - 1, 3, 5); f.fillStyle = '#c8c8d4'; f.fillRect(x + k, y - 1, 1, 1); f.fillStyle = '#8c8c98'; }
    }
    for (const s of g.w.things.values()) if (s.d?.ribbon && s.c * 16 > camX - 40 && s.c * 16 < camX + vw + 10 && s.r * 16 > camY - 60) {
      const o = objOf(s.k);
      const x = Math.round((s.c + o.w) * 16 - 4 - camX);
      const y = s.r * 16 + Math.min(10, o.h * 4) - camY;
      const sway = still ? 0 : Math.round(Math.sin(t * 2.4 + s.id) * 1);
      f.fillStyle = '#120a10'; f.fillRect(x - 1, y - 1, 5, 4); f.fillRect(x - 1 + sway, y + 2, 5, 6);
      f.fillStyle = ribbonInk(s.d.ribbon); f.fillRect(x, y, 3, 2); f.fillRect(x + sway, y + 2, 1, 4); f.fillRect(x + 2 + sway, y + 2, 1, 5);
    }
    if (g.events.feast) {
      const h = g.hearthAt();
      const list = this.garland();
      if (h) for (const d of [-1, 0, 1]) {
        const x = Math.round(h.x + d * 98);
        const y0 = Math.round(h.y - (d ? 60 : 68));
        const r = d ? g.town.floorTry(x, Math.floor(h.y / 16), 4, 6) : Math.floor((h.y - 1) / 16);
        if (r === null) continue;
        const X = x - camX - 1; const y1 = (r + 1) * 16;
        f.fillStyle = '#1a1018'; f.fillRect(X - 1, y0 - 1 - camY, 5, y1 - y0 + 1); f.fillStyle = '#7a5236'; f.fillRect(X, y0 - camY, 3, y1 - y0); f.fillStyle = '#a8764c'; f.fillRect(X, y0 - camY, 1, y1 - y0);
        f.fillStyle = '#1a1018'; f.fillRect(X - 2, y0 - 5 - camY, 7, 5); f.fillStyle = '#e6b254'; f.fillRect(X - 1, y0 - 4 - camY, 5, 3); f.fillStyle = '#ffe9a8'; f.fillRect(X, y0 - 4 - camY, 2, 1);
        f.fillStyle = list[0]![2]; for (let k = 4; k < y1 - y0 - 4; k += 9) f.fillRect(X, y0 + k - camY + 1, 3, 2);
      }
      if (h) for (const d of [-1, 1]) for (let i = 0; i <= 96; i++) { const k = i / 96; f.fillStyle = '#2a1a14'; f.fillRect(Math.round(h.x + d * i - camX), Math.round(h.y - 65 + Math.sin(k * Math.PI) * 17 + k * 6 - camY), 1, 1); }
      for (const [x, y, c] of list) { const X = x - camX; const Y = y - camY + (still ? 0 : Math.round(Math.sin(t * 2 + x) * 0.6)); f.fillStyle = '#1a1018'; f.fillRect(X - 3, Y - 3, 7, 8); f.fillStyle = c; f.fillRect(X - 2, Y - 2, 5, 6); f.fillStyle = '#fff6dc'; f.fillRect(X - 1, Y - 1, 2, 3); f.fillStyle = '#c88a40'; f.fillRect(X - 1, Y - 3, 3, 1); f.fillRect(X, Y + 5, 1, 2); }
    }
  }
  /** Small halos where a flame is, so that a lamp looks lit and not only its wall. */
  private glow(o: Ink, list: readonly Placed[], camX: number, camY: number, t: number, still: boolean): void {
    const dark = 1 - Math.min(1, skyLight(this.g.hour) * (1 - this.g.events.gloom * 0.8) * 1.1);
    o.globalCompositeOperation = 'lighter';
    for (const q of list) {
      const d = objOf(q.k);
      if (!d.light || d.light[0] < 6 || q.d?.out || (d.machine && !q.d?.on) || (q.k === 'camp-ring' && !q.d?.lit)) continue;
      const deep = q.r > this.g.w.top[Math.max(0, Math.min(this.g.w.cols - 1, q.c))]! + 3;
      const k = deep ? 1 : dark;
      if (k < 0.15) continue;
      const x = q.c * 16 + d.w * 8 - camX;
      const y = q.r * 16 + (q.k === 'hearth' ? 30 : d.h > 2 ? 14 : 8) - camY;
      const beat = still ? 1 : 0.9 + 0.1 * Math.sin(t * 8 + q.id);
      halo(o, x, y, (q.k === 'hearth' ? 46 : 15 + d.light[0]) * beat, TONES[d.light[1]]!, 0.2 * k);
    }
    for (const q of this.g.town.walkers) if (q.lost && q.kind === 'guest') halo(o, q.x - camX, q.y - 14 - camY, 18, [0.6, 0.75, 1], 0.14 * q.fade);
    for (const q of this.g.town.walkers) if (q.lamp && q.fade > 0.2) halo(o, q.x + q.dir * 7 - camX, q.y - 12 - camY - (q.air ?? 0), 20, q.pale && !q.warm ? [0.6, 0.78, 1] : [1, 0.8, 0.45], 0.26 * Math.min(1, q.fade)); else if (q.pale && q.fade > 0.2) halo(o, q.x - camX, q.y - 14 - camY, 24, [0.6, 0.78, 1], 0.12 * Math.min(1, q.fade));
    if (this.g.events.feast) for (const [x, y, c] of this.garland()) halo(o, x - camX, y - camY, 9, tint(c), 0.2 + 0.2 * dark);
    for (const q of this.g.wild.foes) if (q.k.glow && !q.beast && q.st !== 'die') halo(o, q.x - camX, q.body.y + q.body.h * 0.3 - camY, q.keeper ? 34 : 11, tint(q.k.glow), 0.2);
    o.globalCompositeOperation = 'source-over';
  }
  private shots(o: Ink, camX: number, camY: number, t: number): void {
    const { wild } = this.g;
    for (const z of wild.zones) {
      const x = Math.round(z.x - camX);
      const y = Math.round(z.y - camY);
      const warn = z.t < z.warn;
      const k = warn ? z.t / z.warn : 1 - (z.t - z.warn) / z.live;
      if (warn) {
        // A place about to hurt: its floor lights up and fills.
        o.globalAlpha = 0.25 + 0.35 * k;
        o.fillStyle = z.color;
        o.fillRect(x, y + z.h - 3, z.w, 3);
        o.globalAlpha = 0.14;
        o.fillRect(x, y, z.w, z.h);
        o.globalAlpha = 0.9;
        o.fillRect(x, y + z.h - 2, Math.round(z.w * k), 2);
        for (let i = 0; i < z.w; i += 6) if (Math.sin(t * 30 + i) > 0.4) o.fillRect(x + i, y + z.h - 4 - Math.floor(k * 6), 1, 2);
      } else if (z.kind === 'root' || z.kind === 'quake' || z.kind === 'wave' || z.kind === 'coal') {
        const high = Math.round(z.h * Math.min(1, k * 2.2));
        for (let i = 0; i < z.w; i += 4) { const h = Math.max(3, high - ((i * 7) % 9)); o.globalAlpha = 0.95; o.fillStyle = z.kind === 'root' ? '#4c3426' : z.kind === 'coal' ? '#c4481c' : '#6e6a78'; o.fillRect(x + i, y + z.h - h, 4, h); o.fillStyle = z.color; o.fillRect(x + i + 1, y + z.h - h, 2, Math.max(2, h >> 1)); o.fillStyle = '#fff6d8'; o.fillRect(x + i + 1, y + z.h - h, 1, 2); }
      } else { o.globalAlpha = 0.55 * k; o.fillStyle = z.color; o.fillRect(x, y, z.w, z.h); o.globalAlpha = 0.8 * k; o.fillStyle = '#ffffff'; o.fillRect(x, y, z.w, 1); o.fillRect(x, y + z.h - 1, z.w, 1); }
      o.globalAlpha = 1;
    }
    for (const q of wild.shots) {
      const x = Math.round(q.x - camX);
      const y = Math.round(q.y - camY);
      const v = Math.hypot(q.vx, q.vy) || 1;
      const ux = q.vx / v;
      const uy = q.vy / v;
      if (q.kind === 'arrow' || q.kind === 'bolt' || q.kind === 'shard' || q.kind === 'key' || q.kind === 'bone') {
        for (let i = 0; i < 9; i++) { o.fillStyle = i < 2 ? '#fff6e0' : i > 6 ? '#c8a878' : q.color || '#a5713f'; o.fillRect(Math.round(x - ux * i), Math.round(y - uy * i), i < 2 ? 2 : 1, i < 2 ? 2 : 1); }
      } else if (q.kind.endsWith('flask') || q.kind === 'charge') { o.fillStyle = '#1a1018'; o.fillRect(x - 3, y - 3, 6, 7); o.fillStyle = q.color; o.fillRect(x - 2, y - 2, 4, 5); o.fillStyle = '#fff6e0'; o.fillRect(x - 1, y - 2, 1, 2); if (q.kind === 'charge' && Math.sin(t * 40) > 0) { o.fillStyle = '#ffe28a'; o.fillRect(x + 1, y - 6, 2, 2); } } else {
        o.globalAlpha = 0.28; o.fillStyle = q.color || '#ffffff'; o.beginPath(); o.arc(x, y, q.r + 4, 0, 7); o.fill();
        for (let i = 1; i < 6; i++) { o.globalAlpha = 0.5 - i * 0.08; o.fillRect(Math.round(x - ux * i * 3) - 1, Math.round(y - uy * i * 3) - 1, 3 - (i >> 1), 3 - (i >> 1)); }
        o.globalAlpha = 1; o.fillRect(x - q.r + 1, y - 1, q.r * 2 - 2, 3); o.fillRect(x - 1, y - q.r + 1, 3, q.r * 2 - 2); o.fillStyle = '#ffffff'; o.fillRect(x - 1, y - 1, 2, 2);
      }
      o.globalAlpha = 1;
    }
    for (const q of wild.foes) { const b = q.aim; if (!b?.on) continue; o.globalAlpha = 0.35 + 0.3 * Math.sin(t * 30); o.strokeStyle = q.k.glow; o.lineWidth = 1; o.beginPath(); o.moveTo(q.x - camX, q.y - camY); o.lineTo(q.x + Math.cos(b.a) * 260 - camX, q.y + Math.sin(b.a) * 260 - camY); o.stroke(); o.globalAlpha = 1; }
    const { me: p } = this.g;
    if (p.swing?.how === 'arms') this.arc(o, p.swing, p.cx - camX, p.cy - 3 - camY, p.facing);
  }
  private star(o: Ink, x: number, y: number): void { for (let i = 0; i < 26; i++) { o.globalAlpha = 1 - i / 26; o.fillStyle = i < 3 ? '#ffffff' : i % 2 ? '#ffe9a8' : '#bfe0ff'; const z = i < 4 ? 5 - i : 1; o.fillRect(Math.round(x - i * 2.1 - z / 2), Math.round(y - i * 2.1 - z / 2), z, z); } o.globalAlpha = 1; }

  /** Where the hand is, and what it is about to do there. */
  private hand(o: Ink, camX: number, camY: number, t: number, px: number, foot: number): void {
    const { g } = this;
    const { hands: h, w } = g;
    for (const [i, q] of h.cracks) {
      let x: number; let y: number;
      if (i >= 0) { x = (i % w.cols) * 16; y = Math.floor(i / w.cols) * 16; } else { const th = w.things.get(-i); if (!th) continue; const d = objOf(th.k); x = th.c * 16 + d.w * 8 - 8; y = (th.r + d.h) * 16 - (th.k.startsWith('tree-') ? 26 : 16); }
      const share = 1 - q.hp / q.most;
      o.fillStyle = 'rgba(12,8,14,.8)';
      const lines = CRACKS[Math.min(3, Math.floor(share * 4))]!;
      for (const [a, b, c, d] of lines) o.fillRect(x - camX + a, y - camY + b, c, d);
    }
    if (g.busy) return;
    const it = h.item;
    const { c, r } = h.at;
    const near = h.near();
    const x = c * 16 - camX;
    const y = r * 16 - camY;
    if (h.build && h.build.mode !== 'place') {
      const b = h.build;
      if (b.mode === 'paste' && b.paste) { this.plan(o, b.paste, h.corner(b.paste, c, r), camX, camY, 0.6, near ? '#a9e6ff' : '#e0645a'); return; }
      const from = b.drag ?? { c, r };
      const x0 = Math.min(from.c, c) * 16 - camX;
      const y0 = Math.min(from.r, r) * 16 - camY;
      const ww = (Math.abs(from.c - c) + 1) * 16;
      const hh = (Math.abs(from.r - r) + 1) * 16;
      o.fillStyle = b.mode === 'raze' ? 'rgba(224,80,70,.22)' : 'rgba(150,210,255,.2)';
      o.fillRect(x0, y0, ww, hh);
      this.box(o, x0, y0, ww, hh, b.mode === 'raze' ? '#ff7a68' : '#a9e6ff');
      return;
    }
    if (!it) { if (h.at.by && near && (w.any(c, r) || h.build)) this.box(o, x, y, 16, 16, 'rgba(255,243,221,.5)'); return; }
    if (it.kit) {
      if (g.raising.busy) return;
      const plan = g.raising.plan(it.kit);
      const a = g.raising.corner(plan, c, r);
      const no = g.raising.no(plan, a.c, a.r);
      this.plan(o, plan, a, camX, camY, no ? 0.32 : 0.62 + 0.12 * Math.sin(t * 4), no ? '#ff7a68' : '#b8f0a0');
      return;
    }
    if (it.tile !== undefined || it.wall !== undefined || it.object) {
      // A hand that has rested a while holds nothing out.
      if (h.at.by && !h.build && g.t - h.moved > 3.5) return;
      if (!h.at.by && !h.build && !g.input.usingPad && Math.abs(g.me.body.vx) > 30) return;
      if (h.build?.drag) { const cells = dragCells(h.build.drag.c, h.build.drag.r, c, r, true); for (const [a, b] of cells) { const no = h.no(it, a, b); o.globalAlpha = no ? 0.3 : 0.7; if (it.object) { o.fillStyle = no ? '#e0645a' : '#9fe08a'; o.fillRect(a * 16 - camX + 4, b * 16 - camY + 4, 8, 8); } else drawItem(o, g.art, it.id, a * 16 - camX, b * 16 - camY); } o.globalAlpha = 1; const f = h.build.drag; this.box(o, Math.min(f.c, c) * 16 - camX, Math.min(f.r, r) * 16 - camY, (Math.abs(f.c - c) + 1) * 16, (Math.abs(f.r - r) + 1) * 16, '#ffe2a0'); return; }
      const no = near ? h.no(it, c, r) : 'Too far away.';
      // With no pointer and no place nearby that would do, there is nothing to show.
      if (no && !h.at.by && !h.build) return;
      o.globalAlpha = no ? 0.45 : 0.62 + 0.14 * Math.sin(t * 5);
      if (it.object) {
        const d = objOf(it.object);
        const a = anchor(d, c, r);
        drawThing(o, g.art, { id: 1, k: it.object, c: a.c, r: a.r, flip: h.flip }, camX, camY, 0, false, true);
        o.globalAlpha = no ? 0.3 : 0.16;
        o.fillStyle = no ? '#e0342a' : '#8fe08a';
        o.fillRect(a.c * 16 - camX, a.r * 16 - camY, d.w * 16, d.h * 16);
        o.globalAlpha = 1;
        this.box(o, a.c * 16 - camX, a.r * 16 - camY, d.w * 16, d.h * 16, no ? '#ff7a68' : '#b8f0a0');
        if (d.reach || d.id === 'waylight') { const R = (d.id === 'waylight' ? 17 : Number(d.reach)) * 16; o.globalAlpha = 0.5; o.strokeStyle = '#ffd98a'; o.setLineDash([3, 5]); o.lineWidth = 1; o.beginPath(); o.arc(a.c * 16 + d.w * 8 - camX, a.r * 16 + d.h * 8 - camY, R, 0, 7); o.stroke(); o.setLineDash([]); o.globalAlpha = 1; }
      } else { drawItem(o, g.art, it.id, x, y); o.globalAlpha = 1; this.box(o, x, y, 16, 16, no ? '#ff7a68' : '#b8f0a0'); }
      o.globalAlpha = 1;
      return;
    }
    if (it.tool || it.grows) { const n = w.get(c, r); const th = w.any(c, r); if (n || th || it.tool?.does || it.grows) this.box(o, x, y, 16, 16, near ? 'rgba(255,243,221,.75)' : 'rgba(224,100,90,.5)'); }
    if (it.arms && h.at.by && ARMS[it.arms.kind]?.shoots) { const a = Math.atan2(h.at.y - (foot - 14), h.at.x - px); o.fillStyle = 'rgba(255,243,221,.5)'; for (let i = 2; i < 7; i++) o.fillRect(Math.round(px - camX + Math.cos(a) * i * 9), Math.round(foot - 14 - camY + Math.sin(a) * i * 9), 1, 1); }
  }
  /** Something drawn on paper, laid over the land where it would stand. */
  private plan(o: Ink, p: Blueprint, a: { c: number; r: number }, camX: number, camY: number, k: number, color: string): void {
    const { g } = this;
    o.globalAlpha = k;
    p.walls.forEach((n, i) => { if (n) { o.fillStyle = '#5a4a58'; o.fillRect((a.c + (i % p.w)) * 16 - camX, (a.r + Math.floor(i / p.w)) * 16 - camY, 16, 16); } });
    p.tiles.forEach((n, i) => { const d = n ? TILES[n]?.drop : null; if (d) drawItem(o, g.art, d, (a.c + (i % p.w)) * 16 - camX, (a.r + Math.floor(i / p.w)) * 16 - camY); });
    for (const q of p.things) drawThing(o, g.art, { id: 1, k: q.k, c: a.c + q.x, r: a.r + q.y, flip: q.flip }, camX, camY, 0, false, true);
    o.globalAlpha = 1;
    this.box(o, a.c * 16 - camX, a.r * 16 - camY, p.w * 16, p.h * 16, color);
  }
  /** What the hands press, as it is bound just now. */
  private hold(): Hold {
    const { g } = this;
    const kind = g.input.usingPad ? 'pad' : document.documentElement.classList.contains('has-touch') || g.ui.root.classList.contains('has-touch') ? 'touch' : 'keys';
    const short = (s: string) => ({ '←': '←', '→': '→', Space: 'SPACE' } as Record<string, string>)[s] ?? s.toUpperCase().replace(/[^A-Z0-9←→↑↓]/g, '').slice(0, 6);
    if (kind === 'touch') return { kind, left: '←', right: '→', jump: '', use: '', make: '' };
    return kind === 'pad' ? { kind, left: '', right: '', jump: 'A', use: 'Y', make: 'LT' } : { kind, left: short(primaryKey('left') ?? 'A'), right: short(primaryKey('right') ?? 'D'), jump: short(primaryKey('jump') ?? 'Space'), use: short(primaryKey('interact') ?? 'E'), make: 'T' };
  }
  /** The spark, what it shows, what the fire would like, and what is on its way into it. */
  private lead(o: Ink, camX: number, camY: number, t: number, px: number, foot: number): void {
    const { g } = this;
    const { guide: q } = g;
    const W = g.r.w;
    const H = g.r.h;
    const { still } = this;
    for (const f of g.flights) { if (f.t < 0) continue; const k = f.t / 0.5; const e = k * k * (3 - 2 * k); const x = f.x + (f.tx - f.x) * e; const y = f.y + (f.ty - f.y) * e - Math.sin(k * Math.PI) * 34; drawItem(o, g.art, f.id, Math.round(x - camX) - 8, Math.round(y - camY) - 8); }
    const { signs } = g.hands;
    signs.length = 0;
    if (g.busy) return;
    const h = g.hearthAt();
    const want = g.hungry;
    const telling = g.hud.telling;
    if (h && want.length && !telling && Math.hypot(h.x - g.me.cx, h.y - g.me.cy) < 104 && !g.wild.tide && !g.wild.keeper) { const hy = g.w.things.get(g.s.hearth.thing)!.r * 16 - camY - 8; const y = Math.max(34, hy); drawWants(o, g.art, want, h.x - camX, y, t, g.nudge); signs.push({ x: h.x - camX - want.length * 11 - 2, y: y - 30, w: want.length * 22 + 4, h: 34, tx: h.x, ty: h.y, id: g.s.hearth.thing }); }
    const s = q.spark;
    if (s.on > 0) {
      const x = s.x - camX;
      const y = s.y - camY;
      const [dx, dy] = [x - W / 2, y - H / 2];
      const k = Math.min((W / 2 - 24) / Math.max(1, Math.abs(dx)), (H / 2 - 50) / Math.max(1, Math.abs(dy)));
      const own = q.at && q.now?.step.things?.includes('hearth') && want.length > 0;
      if (k < 1) drawPointer(o, g.art, q.now?.step.id ?? 'hearth', W / 2 + dx * k, H / 2 + dy * k, Math.atan2(dy, dx), still ? 0 : t);
      else if (!own) { drawSpark(o, x, y, t, s.on, still); if (q.at && q.at.id >= 0) signs.push({ x: x - 9, y: y - 10, w: 18, h: 20, tx: q.at.x, ty: q.at.y, id: q.at.id }); }
    }
    const l = q.lesson;
    if (!l || telling) return;
    const keys = this.hold();
    if (l === 'walk' || l === 'jump' || l === 'make') drawLesson(o, l, keys, px - camX, foot - 40 - camY, t);
    else if (l === 'click' && g.hands.item && !q.at) { const p = this.ghost(); if (p) drawLesson(o, l, keys, p.x - camX, p.y - camY, t); }
    else if (q.at) { drawLesson(o, l, keys, q.at.x - camX, q.at.top - camY - 14, t); if (q.at.id >= 0) signs.push({ x: q.at.x - camX - 12, y: q.at.top - camY - 46, w: 24, h: 28, tx: q.at.x, ty: q.at.y, id: q.at.id }); }
  }
  /** The top of what the hand is holding out. */
  private ghost(): { x: number; y: number } | null {
    const { g } = this;
    const { c, r } = g.hands.at;
    const it = g.hands.item;
    if (it?.kit) { const p = g.raising.plan(it.kit); const a = g.raising.corner(p, c, r); return { x: (a.c + p.w / 2) * 16, y: a.r * 16 }; }
    if (it?.object) { const d = objOf(it.object); const a = anchor(d, c, r); return { x: a.c * 16 + d.w * 8, y: a.r * 16 }; }
    return it ? { x: c * 16 + 8, y: r * 16 } : null;
  }
  /** Four corners round something. */
  private box(o: Ink, x: number, y: number, w: number, h: number, color: string): void {
    const n = Math.min(5, w >> 2, h >> 2);
    for (const [c, d] of [['rgba(10,6,12,.65)', 1], [color, 0]] as const) {
      o.fillStyle = c;
      const X = x - d; const Y = y - d; const W = w + d * 2; const H = h + d * 2;
      for (const [a, b, i, j] of [[X, Y, n, 1], [X, Y, 1, n], [X + W - n, Y, n, 1], [X + W - 1, Y, 1, n], [X, Y + H - 1, n, 1], [X, Y + H - n, 1, n], [X + W - n, Y + H - 1, n, 1], [X + W - 1, Y + H - n, 1, n]] as const) o.fillRect(a, b, i, j);
    }
  }
  /** The breath one has left under water. The last one is red. */
  private breath(o: Ink, x: number, y: number): void {
    const n = this.g.me.bubbles;
    if (n === null || this.g.lost) return;
    for (let i = 0; i < BUBBLES; i++) {
      const X = Math.round(x) - BUBBLES * 4 + i * 8;
      const Y = Math.round(y);
      const full = i < n;
      o.fillStyle = '#0c1a28'; o.fillRect(X + 1, Y, 5, 7); o.fillRect(X, Y + 1, 7, 5);
      if (!full) continue;
      o.fillStyle = n === 1 ? '#ff7a5a' : '#8ecbf0'; o.fillRect(X + 2, Y + 1, 3, 5); o.fillRect(X + 1, Y + 2, 5, 3);
      o.fillStyle = n === 1 ? '#ffd2b8' : '#eafaff'; o.fillRect(X + 2, Y + 2, 2, 1); o.fillRect(X + 2, Y + 3, 1, 1);
    }
  }
  /** Bars, bubbles and numbers. */
  private over(o: Ink, camX: number, camY: number, t: number, lerp: (a: number, b: number) => number): void {
    const { g } = this;
    for (const q of g.wild.foes) if (!q.keeper && q.hp < q.max && q.st !== 'die') { const w = Math.max(14, q.body.w); const x = Math.round(q.x - w / 2 - camX); const y = Math.round(q.body.y - 7 - camY); o.fillStyle = '#120a10'; o.fillRect(x - 1, y - 1, w + 2, 4); o.fillStyle = '#4a2028'; o.fillRect(x, y, w, 2); o.fillStyle = q.beast ? '#c8a24a' : '#e0564a'; o.fillRect(x, y, Math.max(1, Math.round((w * q.hp) / q.max)), 2); }
    for (const q of g.town.walkers) {
      const b = q.bubble;
      if (!b || q.fade < 0.4) continue;
      const x = Math.round(lerp(q.px, q.x) - camX);
      const y = Math.round(lerp(q.py, q.y) - camY) - 40 + (Math.sin(t * 3 + q.id) > 0 ? 0 : 1);
      const wide = b.icon && b.mood ? 30 : 20;
      const X = x - (wide >> 1);
      o.fillStyle = '#1a1018'; o.fillRect(X - 1, y - 18, wide + 2, 20); o.fillRect(x - 2, y + 2, 5, 2); o.fillRect(x - 1, y + 4, 3, 1);
      o.fillStyle = '#efe2c4'; o.fillRect(X, y - 17, wide, 18); o.fillRect(x - 1, y + 1, 3, 2);
      o.fillStyle = '#fff6dc'; o.fillRect(X, y - 17, wide, 1);
      o.fillStyle = '#c8b48a'; o.fillRect(X, y, wide, 1);
      if (b.icon) drawItem(o, g.art, b.icon, X + 2, y - 16);
      if (b.mood) { const m = MOODS[b.mood]!; o.fillStyle = MOOD_INK[b.mood]!; const ox = b.icon ? X + 21 : x - 5; const z = b.icon ? 1 : 2; m.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') o.fillRect(ox + i * z, y - (b.icon ? 11 : 13) + j * z, z, z); })); }
    }
    for (const n of g.numbers) {
      const k = n.t / 0.9;
      const y = Math.round(n.y - camY - 14 * (1 - (1 - k) ** 2));
      let x = Math.round(n.x - camX - n.n.length * 2);
      o.globalAlpha = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
      for (const ch of n.n) { const d = NUM[ch]; if (d) for (const [c, q] of [['#1a0e14', 1], [n.color, 0]] as const) { o.fillStyle = c; d.forEach((row, j) => [...row].forEach((p, i) => { if (p !== '#') return; if (q) o.fillRect(x + i - 1, y + j - 1, 3, 3); else o.fillRect(x + i, y + j, 1, 1); })); } x += 4; }
      o.globalAlpha = 1;
    }
    // Something is happening, and not where one is looking.
    const s = g.events.sight;
    if (s && !g.busy && g.guide.spark.on <= 0) {
      const W = g.r.w; const H = g.r.h;
      const [dx, dy] = [s.x - camX - W / 2, s.y - camY - H / 2];
      const k = Math.min((W / 2 - 22) / Math.max(1, Math.abs(dx)), (H / 2 - 46) / Math.max(1, Math.abs(dy)));
      if (k < 1) {
      const x = Math.round(W / 2 + dx * k); const y = Math.round(H / 2 + dy * k);
      o.globalAlpha = 0.82 + 0.16 * Math.sin(t * 3);
      o.fillStyle = '#1a1018'; o.fillRect(x - 11, y - 9, 22, 18); o.fillRect(x - 9, y - 11, 18, 22); o.fillStyle = '#efe2c4'; o.fillRect(x - 10, y - 8, 20, 16); o.fillRect(x - 8, y - 10, 16, 20); o.fillStyle = '#c8b48a'; o.fillRect(x - 8, y + 9, 16, 1);
      drawItem(o, g.art, s.icon, x - 8, y - 8);
      const a = Math.atan2(dy, dx); o.fillStyle = '#ffd98a'; for (let i = 0; i < 4; i++) { const q = 15 + i; o.fillRect(Math.round(x + Math.cos(a) * q - (3 - i)), Math.round(y + Math.sin(a) * q - (3 - i)), (3 - i) * 2 + 1, (3 - i) * 2 + 1); }
      o.globalAlpha = 1;
      }
    }
    const f = g.focus;
    if (f && !g.busy) { const d = objOf(f.t.k); const x = Math.round(f.t.c * 16 + d.w * 8 - camX); const y = f.t.r * 16 - camY - 6 - (Math.sin(t * 4) > 0 ? 1 : 0); o.fillStyle = '#1a1018'; o.fillRect(x - 4, y - 1, 9, 3); o.fillRect(x - 3, y + 2, 7, 1); o.fillRect(x - 2, y + 3, 5, 1); o.fillRect(x - 1, y + 4, 3, 1); o.fillStyle = '#ffe2a0'; o.fillRect(x - 3, y, 7, 1); o.fillRect(x - 2, y + 1, 5, 1); o.fillRect(x - 1, y + 2, 3, 1); o.fillRect(x, y + 3, 1, 1); }
  }
  /** The cold coming in from the sides. */
  private edge(o: Ink, w: number, h: number, k: number): void {
    const a = Math.min(1, k);
    for (const [i, q] of [[0, 0.34], [6, 0.24], [14, 0.14], [24, 0.08]] as const) { o.fillStyle = `rgba(150,170,214,${q * a})`; o.fillRect(0, i, w, 8); o.fillRect(0, h - i - 8, w, 8); o.fillRect(i, 0, 8, h); o.fillRect(w - i - 8, 0, 8, h); }
  }
}
const METAL: Readonly<Record<string, string>> = { timber: '#c89a68', stone: '#b8b4be', bone: '#e8dcc0', copper: '#e09a5a', iron: '#c8ccd8', silver: '#e8f0ff', ember: '#ff9a3a', gilded: '#ffd86a', crimson: '#e84a5a', basalt: '#8a7a90', obsidian: '#a06af0', gatesteel: '#8fd8ff' };
const CRACKS: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[7, 5, 1, 3], [8, 8, 2, 1]],
  [[7, 4, 1, 4], [8, 8, 2, 1], [5, 9, 3, 1], [10, 9, 1, 3]],
  [[7, 2, 1, 6], [8, 8, 3, 1], [4, 9, 4, 1], [11, 9, 1, 4], [3, 10, 1, 3], [12, 5, 2, 1], [11, 6, 1, 2]],
  [[7, 0, 1, 8], [8, 8, 3, 1], [3, 9, 5, 1], [11, 9, 1, 5], [2, 10, 1, 4], [12, 4, 3, 1], [11, 5, 1, 3], [6, 10, 1, 5], [12, 13, 2, 1], [1, 5, 4, 1], [4, 6, 1, 3]],
];
const tints = new Map<string, readonly [number, number, number]>();
function tint(hex: string): readonly [number, number, number] { let q = tints.get(hex); if (!q) { q = /^#[0-9a-f]{6}/i.test(hex) ? [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255] : [1, 1, 1]; tints.set(hex, q); } return q; }
const halos = new Map<string, HTMLCanvasElement>();
/** Rings of light in four flat steps, kept by colour and size. */
/** Water by land: over ash already drawn, by itself, its depth, and the line of light on it. The first is what lies under the ground, the last is ash. */
const W = (r: number, g: number, b: number, line: string): readonly [string, string, string, string] => [`rgba(${r},${g},${b},.8)`, `rgba(${r},${g},${b},.6)`, `rgba(${r >> 1},${g >> 1},${(b * 0.66) | 0},.36)`, line];
const WATERS: readonly (readonly [string, string, string, string])[] = [W(44, 104, 142, '#8fd0e0'), W(52, 126, 166, '#b4e8f2'), W(70, 112, 128, '#dcd2b0'), W(74, 142, 184, '#eafaff'), W(46, 104, 88, '#a8d8b4'), W(96, 128, 122, '#e4e2c4'), W(48, 158, 160, '#c4fff4'), W(96, 132, 176, '#ffd9e6'), W(92, 74, 84, '#ffb070'), W(112, 118, 132, '#c4c6d0')];
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** A lantern in somebody's hand. */
function hang(f: Ink, x: number, y: number): void { const X = Math.round(x); const Y = Math.round(y); f.fillStyle = '#1a1018'; f.fillRect(X - 2, Y - 2, 5, 8); f.fillStyle = '#c88a40'; f.fillRect(X - 1, Y - 1, 3, 1); f.fillRect(X - 1, Y + 4, 3, 1); f.fillStyle = '#ffe2a0'; f.fillRect(X - 1, Y, 3, 4); f.fillStyle = '#fffdf0'; f.fillRect(X, Y + 1, 1, 2); }
function halo(o: Ink, x: number, y: number, r: number, t: readonly [number, number, number], a: number): void {
  const R = Math.max(4, Math.round(r / 4) * 4);
  const key = `${R}:${(t[0] * 15) | 0}:${(t[1] * 15) | 0}:${(t[2] * 15) | 0}`;
  let c = halos.get(key);
  if (!c) {
    c = canvas(R * 2, R * 2);
    const g = inkOf(c);
    // Light that thins out in dithered steps, never in rings.
    const img = g.createImageData(R * 2, R * 2);
    for (let Y = 0; Y < R * 2; Y++) for (let X = 0; X < R * 2; X++) {
      const d = Math.hypot(X - R + 0.5, Y - R + 0.5) / R;
      if (d >= 1) continue;
      const a = Math.floor((1 - d) * (1 - d) * 9 + DITHER[(Y & 3) * 4 + (X & 3)]! / 16) / 9;
      const at = (Y * R * 2 + X) * 4;
      for (let q = 0; q < 3; q++) img.data[at + q] = t[q]! * 255;
      img.data[at + 3] = Math.min(1, a) * 255;
    }
    g.putImageData(img, 0, 0);
    if (halos.size > 120) halos.clear();
    halos.set(key, c);
  }
  o.globalAlpha = Math.min(1, a * 2.4);
  o.drawImage(c, Math.round(x) - R, Math.round(y) - R);
  o.globalAlpha = 1;
}
