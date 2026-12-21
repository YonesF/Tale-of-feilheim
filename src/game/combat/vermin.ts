/**
 * The Colosseum's vermin (T-146): the cricket, the spider, the maggot, the fly and the centipede, and the pit that fights
 * beside every champion. They keep the horrors' rhythm (T-138): marks first, then blows in turn, then a rest to be
 * punished in; but these cover the ground between, by leap, thread, crawl, wing and a thousand legs.
 * tests/vermin.test.ts proves every volley can be lived through on foot.
 */
import { RUN_FRAMES } from '../world/gait.ts';
import { SILK, pressOf } from '../data/arts.ts';
import { airborne, launch, wingFrame, type Flight } from './flight.ts';
import { FLIGHT, HUNT, LEAP } from '../data/gaits.ts';
import { KING, PIT, PIT_PATIENCE, PIT_TELL, ROT_KEYS, ROTS, VERMIN, VERMIN_KINDS, VERMIN_SHEET as SHEET, VERMIN_TIMING as TIMING, type Rot, type VerminKind } from '../data/vermin.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import type { Sfx } from '../../scripts/sound.ts';
import { Foe } from './foes.ts';
import { chases, footfall, gaitOf, groundUnder, onLedge, runFrame } from './sprint.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { overlap, type Box, type Light, type World } from './types.ts';

const WIDOW_PIVOT = 31;
let bodies: HTMLImageElement | undefined;
let rots: HTMLImageElement | undefined;
let runs: HTMLImageElement | undefined;
/** The baked sheets (scripts/bake-vermin.mjs), loaded with the Colosseum. */
export function setVerminArt(creatures: HTMLImageElement, strikes: HTMLImageElement, running: HTMLImageElement): void {
  runs = running;
  bodies = creatures;
  rots = strikes;
}

export interface RotStrike { rot: Rot; x: number; delay: number; dir: number }
interface Mark extends RotStrike { done: boolean }

/** One of the pit's throws at `aim`, between its walls. `n` varies it. */
export function pitVolley(what: string, n: number, aim: number, left: number, right: number): RotStrike[] {
  const s = n % 2 ? 1 : -1;
  const from = (way: number) => (way > 0 ? left : right);
  switch (what) {
    case 'spears':
      return [-1, 0, 1].map((i) => ({ rot: 'spear', x: Math.round(aim + i * 52 * s), delay: (i + 1) * 0.3, dir: 1 }));
    case 'geysers':
      return [-2, -1, 1, 2].map((i) => ({ rot: 'geyser', x: Math.round(aim + i * 44), delay: Math.abs(i) === 2 ? 0 : 0.35, dir: 1 }));
    case 'skull':
      return [0, 1].map((i) => ({ rot: 'skull', x: from(s), delay: i * 0.85, dir: s }));
    case 'wisp':
      return [0, 1].map((i) => ({ rot: i ? 'skull' : 'wisp', x: from(s), delay: i * 0.95, dir: s }));
    case 'crossfire':
      return [1, -1].map((way, i) => ({ rot: i ? 'wisp' : 'skull', x: from(way * s), delay: i * 1, dir: way * s }));
    default:
      return [];
  }
}

/** The box of a strike `age` seconds after it went live, over `floor`; null when it is not deadly. */
export function rotBox(s: RotStrike, age: number, floor: number): Box | null {
  const d = ROTS[s.rot];
  if (age < TIMING.land || age >= d.live) return null;
  return { x: s.x + s.dir * d.speed * age - d.w / 2, y: floor - d.lift - d.h, w: d.w, h: d.h };
}

/** The walls either side of `x` at `y`: what stands between them is the ring. */
function walls(w: World, x: number, y: number): number[] {
  let l = x;
  let r = x;
  while (l > x - 900 && !w.solidAt(l - 8, y - 20)) l -= 8;
  while (r < x + 900 && !w.solidAt(r + 8, y - 20)) r += 8;
  return [l, r];
}

/** Each strike's own noise as it lands. */
const NOISE: Partial<Record<Rot, Sfx>> = {
  chirr: 'chirr', swarm: 'buzz', bile: 'squelch', venom: 'squelch', grub: 'squelch', geyser: 'squelch', legs: 'skitter', breach: 'skitter',
  spear: 'bones', silk: 'blade', web: 'hiss', skull: 'flare', wisp: 'flare',
};

/** What the vermin and the pit share: marks on the ground, the blows that follow, and how they are drawn. */
abstract class Rotten extends Foe {
  protected marks: Mark[] = [];
  protected spent = false;
  protected tell = 1;
  protected length = 0;
  protected ring: number[] = [0, 0];

  protected open(list: readonly RotStrike[], tell: number): void {
    const [l, r] = this.ring as [number, number];
    this.marks = list.filter((s) => ROTS[s.rot].speed > 0 || (s.x > l + 8 && s.x < r - 8)).map((s) => ({ ...s, done: false }));
    this.tell = tell;
    this.length = Math.max(0.3, ...this.marks.map((m) => m.delay + ROTS[m.rot].live)) + TIMING.fade * 0.5;
    this.spent = false;
  }

  /** The seconds since the volley went live; below 0 while it is only marked. */
  protected abstract since(): number;

  attackBox(target?: Box): Box | null {
    const now = this.since();
    if (this.dead || now < 0 || this.spent || this.stunT > 0) return null;
    for (const m of this.marks) {
      const box = rotBox(m, now - m.delay, this.y);
      if (!box || (target && !overlap(box, target))) continue;
      this.damage = ROTS[m.rot].damage;
      if (target) this.spent = true;
      return box;
    }
    return null;
  }

  protected beat(w: World): void {
    const now = this.since();
    for (const m of this.marks) {
      if (m.done || now < m.delay) continue;
      m.done = true;
      const { h, speed } = ROTS[m.rot];
      w.sfx(NOISE[m.rot] ?? 'slam');
      w.shake(speed ? 0.1 : h > 70 ? 0.24 : 0.18);
      if (!speed) w.burst(m.x, this.y - 4, 8, ['#d8c49a', '#8a7350', '#5d4a34'], 90, 4, 0.6);
    }
  }

  protected drawMarks(r: Renderer, camX: number, camY: number): void {
    if (!rots || this.stunT > 0) return;
    const S = SHEET.rot;
    const now = this.since();
    for (const m of this.marks) {
      const age = now - m.delay;
      const D = ROTS[m.rot];
      if (age < -this.tell || age >= D.live + TIMING.fade) continue;
      let k: number;
      if (age < 0) k = Math.min(S.tell - 1, Math.floor((1 + age / this.tell) * S.tell));
      else if (D.speed) k = S.tell + (age < D.live ? Math.floor(age * 18) % 7 : 7 + Math.min(2, Math.floor(((age - D.live) / TIMING.fade) * 3)));
      else k = S.tell + Math.min(S.strike - 1, Math.floor((age / (D.live + TIMING.fade)) * S.strike));
      r.ctx.save();
      r.ctx.translate(Math.round(m.x + m.dir * D.speed * Math.max(0, age) - camX), Math.round(this.y - camY));
      r.ctx.scale(m.dir < 0 ? -1 : 1, 1);
      r.ctx.drawImage(rots, k * S.w, ROT_KEYS.indexOf(m.rot) * S.h, S.w, S.h, -S.x, -S.y, S.w, S.h);
      r.ctx.restore();
    }
  }

  protected markLights(out: Light[]): void {
    const now = this.since();
    for (const m of this.marks) {
      const D = ROTS[m.rot];
      const age = now - m.delay;
      if (age >= 0 && age < D.live) out.push([m.x + m.dir * D.speed * age, this.y - D.lift - Math.min(34, D.h / 2), 46, 0.8]);
    }
  }
}

export class Vermin extends Rotten {
  readonly kind: VerminKind;
  protected rage = 0;
  protected turn = 0;
  protected from = 0;
  protected to = 0;
  protected awake = false;
  private skit = 0;
  private flight: Flight | null = null;
  private lastRoute = -1;
  private groundVolleys = 0;
  private climb = 0;
  private bank = 0;
  private twitch = 0;
  private scratch = 0;
  /** Its last move was the leap, so next it comes on its legs; whether it runs now, how far (px), and the rest it owes (s) (T-150). */
  private sprang = false;
  private chained = 0;
  protected going = false;
  private ran = 0;
  /** Distance along the Widow's stride. Backing away reverses her footwork. */
  private stride = 0;

  private widowWalk(dx: number, aim: number): void {
    if (Math.abs(aim - this.x) > 32) this.facing = Math.sign(aim - this.x);
    this.stride += dx * this.facing;
  }
  private owed = 0;
  /** The level its leap began on (T-153): the cricket lands on the ledge you stand on, and the mark is there from the start. */
  private rose = 0;

  constructor(kind: VerminKind, x: number, y: number, rng: Rng) {
    super(x, y, rng, VERMIN[kind].hp, 'dormant');
    this.kind = kind;
  }
  override get isBoss(): boolean {
    return true;
  }
  /** How many rages it has passed: its song grows with them. */
  get fury(): number {
    return this.rage;
  }
  wake(w: World): void {
    if (this.awake) return;
    this.awake = true;
    this.ring = walls(w, this.x, this.y);
    this.set('roar');
    w.sfx(this.kind === 'cricket' ? 'chirr' : this.kind === 'fly' ? 'buzz' : this.kind === 'maggot' ? 'squelch' : 'skitter');
    w.sfx('roar');
    w.shake(0.5);
  }
  protected since(): number {
    return this.state === 'cast' ? this.t : this.state === 'tell' || this.state === 'go' ? this.t - this.tell : -9;
  }

  hurtbox(): Box | null {
    const d = VERMIN[this.kind];
    // High on her thread the spider is out of reach.
    if (this.dead || !this.awake || (this.state === 'go' && this.kind === 'spider')) return null;
    return { x: this.x - d.width / 2, y: this.y - this.lift() - d.height, w: d.width, h: d.height };
  }
  /** How far off the floor it is (px): a leap's arc, the fly's hover. */
  protected lift(): number {
    const { go } = VERMIN[this.kind];
    if (this.kind === 'spider' && this.state === 'go') return this.climb;
    if (this.flight) return this.flight.up + (this.kind === 'fly' ? 8 : 0);
    const hover = this.kind === 'fly' && !this.dead ? 8 + Math.sin(this.t * 4) * 4 + (this.state === 'cast' && this.going ? 10 * (1 - Math.cos(this.t * 8)) : 0) : 0;
    if (this.state !== 'go' || !go.arc) return hover;
    const k = Math.min(1, this.t / go.time);
    // Its feet are already counted where it will land; the picture comes over from where it sprang.
    return hover + Math.sin(k * Math.PI) * go.arc + (this.y - this.rose) * (1 - k);
  }

  hit(dmg: number, _dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    const d = VERMIN[this.kind];
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.1;
    w.burst(this.x, this.y - d.height * 0.6, 5, [d.color, '#7a8f3a', '#3f4a1e'], 80, 4, 0.6);
    if (!this.hp) {
      this.dead = true;
      this.marks = [];
      this.set('dying');
      w.sfx('squelch');
      w.sfx('roar');
      w.stop(0.25);
      w.shake(0.7);
      w.burst(this.x, this.y - d.height * 0.5, 40, [d.color, '#9fb04a', '#4c5a22', '#e9e0b0'], 150, 4, 1.4);
    }
    return true;
  }

  update(dt: number, w: World): void {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    if (this.dead) {
      if (this.t >= TIMING.death) this.gone = true;
      return;
    }
    if (!this.awake) return;
    const d = VERMIN[this.kind];
    const aim = w.player.x + w.player.w / 2;
    this.twitch = Math.max(0, this.twitch - dt);
    this.scratch = Math.max(0, this.scratch - dt);
    if (this.flight) {
      if (airborne(this, this.flight, dt, w)) return;
      this.flight = null;
    }
    const next = d.rage[this.rage];
    if (next !== undefined && this.hp <= this.maxHp * next && this.grounded) {
      this.rage++;
      this.marks = [];
      this.turn = 0;
      this.set('roar');
      w.sfx('roar');
      w.sfx('squelch');
      w.shake(0.6);
      w.shove(this.x, 190);
      w.burst(this.x, this.y - d.height * 0.6, 26, [d.color, '#e9e0b0'], 130, 3, 0.9);
      return;
    }
    switch (this.state) {
      case 'tell':
        if (this.t >= this.tell) this.set('cast');
        return;
      case 'cast':
        this.beat(w);
        // Hold her jaws over the release point until the last filament has detached.
        if (this.kind === 'spider' && this.arts?.shots.some(s => s.land === 'webnet' && s.age < s.b * SILK.detach)) return;
        // Art calls already own their world coordinates. Leave the casting pose after release,
        // but never move a marked landing or cut into the punishable rest.
        if (!this.marks.length && this.t > 0.32 && this.pursuit) {
          // Leave at least one grounded volley between passes and keep the cricket on its ledge.
          if (this.t - dt <= .32 && (this.kind === 'fly' ||
              (this.kind === 'cricket' && !onLedge(w, this.x, this.y)))) {
            if (this.groundVolleys) this.groundVolleys--;
            else {
              this.flight = launch(this.kind, this.x, aim, w, this.lastRoute);
              this.lastRoute = this.flight.route;
              this.groundVolleys = this.kind === 'cricket' && w.rng.next() < .5 ? 2 : 1;
              return;
            }
          }
          this.scurry(dt, w, aim);
        }
        if (this.t >= this.length) {
          // One upon another, as many as the ring's wrath asks.
          const chain = this.marks.length ? 0 : pressOf(this.wrath).chain;
          this.marks = [];
          if (this.chained + 1 < chain) {
            // It keeps its place until the air is clear enough for the next.
            if (!this.arts!.clearFor(this)) return;
            this.chained++;
            return this.attack(w, aim);
          }
          this.chained = 0;
          this.going = false;
          this.set('recover');
        }
        return;
      case 'go':
        this.travel(w, aim);
        return;
      case 'recover':
        this.facing = aim < this.x ? -1 : 1;
        {
          const rest = d.rest * TIMING.rageRest ** this.rage * pressOf(this.wrath).rest;
          if (this.sprang && gaitOf(this.kind)) {
            if (this.t < rest * HUNT.spent) return;
            this.owed = rest * (1 - HUNT.spent);
            this.going = false;
            this.set('hunt');
          } else if (this.t >= rest) this.setOff(w, aim);
        }
        return;
      case 'hunt':
        this.hunt(dt, w, aim);
        return;
      default:
        this.facing = aim < this.x ? -1 : 1;
        if (this.t >= TIMING.roar) this.attack(w, aim);
    }
  }

  private scurry(dt: number, w: World, aim: number): void {
    const vx = this.pursuit!.velocity(this, aim - this.x, dt, w);
    const next = this.x + vx * dt;
    const way = Math.sign(vx);
    this.going = Math.abs(vx) > 4 && w.groundAt(next, this.y + 2);
    if (!this.going) return;
    if (this.kind === 'spider') this.widowWalk(next - this.x, aim);
    else if (way !== this.facing && !this.twitch) {
      this.twitch = w.reduced ? 0 : 0.14;
      if (!this.scratch) w.sfx(this.kind === 'fly' ? 'buzz' : this.kind === 'maggot' ? 'squelch' : 'mandible');
      this.scratch = 0.38;
    }
    if (this.kind !== 'spider') this.facing = way;
    this.ran += Math.abs(next - this.x);
    this.x = next;
    if (!this.scratch && this.kind !== 'fly') {
      this.scratch = this.kind === 'maggot' ? 0.68 : 0.31;
      w.sfx(this.kind === 'maggot' ? 'squelch' : 'skitter');
    }
  }

  /** On its legs, then a volley from close by. */
  private hunt(dt: number, w: World, aim: number): void {
    const g = gaitOf(this.kind)!;
    const [l, r] = this.ring as [number, number];
    const half = TIMING.margin + VERMIN[this.kind].width / 2;
    const vx = this.pursuit?.velocity(this, aim - this.x, dt, w);
    const direction = vx ? Math.sign(vx) : aim < this.x ? -1 : 1;
    if (this.kind !== 'spider') this.facing = direction;
    const step = (vx === undefined ? g.speed + g.rage * this.rage : Math.abs(vx)) * dt;
    const to = Math.max(l + half, Math.min(r - half, this.x + direction * step));
    // Up on a ledge it cannot run after you: it leaps again (T-153).
    if (onLedge(w, this.x, this.y) && (!w.groundAt(to, this.y + 2) || Math.abs(w.player.y + w.player.h - this.y) > LEAP.level)) {
      if (this.t >= this.owed && this.arts!.clearFor(this)) this.setOff(w, aim);
      return;
    }
    this.going = (vx === undefined ? chases(g, Math.abs(aim - this.x), this.going) : !!vx) && Math.abs(to - this.x) > step * 0.5;
    if (this.going) {
      if (this.kind === 'spider') this.widowWalk(to - this.x, aim);
      this.x = to;
      footfall(w, g, this.ran, this.ran + step, this.x, this.y, direction);
      this.ran += step;
    }
    if (this.t < this.owed || (this.going && this.t < this.owed + g.time) || !this.arts!.clearFor(this)) return;
    this.going = false;
    this.attack(w, aim);
  }

  /** Not in the middle of a leap, so it may stop to rage. */
  protected get grounded(): boolean {
    return this.state !== 'go';
  }

  /** Between volleys it comes for you, its own way. */
  protected setOff(w: World, aim: number): void {
    const d = VERMIN[this.kind];
    const [l, r] = this.ring as [number, number];
    const side = this.x < aim ? -1 : 1;
    // The fly lands on the far side half the time, so nobody owns a corner.
    const s = this.turn % 2 && this.kind === 'fly' ? -side : side;
    const land = d.go.doom ? aim : aim + s * d.stand;
    this.sprang = true;
    this.going = false;
    this.from = this.x;
    this.to = Math.max(l + TIMING.margin + d.width / 2, Math.min(r - TIMING.margin - d.width / 2, land));
    if (!d.go.arc) this.to = this.x + Math.sign(this.to - this.x) * Math.min(84 + this.rage * 24, Math.abs(this.to - this.x));
    this.facing = this.to >= this.x ? 1 : -1;
    this.rose = this.y;
    // The cricket comes down on whatever you stand on: a ledge is no shelter (T-153).
    if (this.kind === 'cricket') {
      // Whatever is under you, in the air or at a ledge's very end; and it lands on that, not beside it.
      const under = groundUnder(w, w.player);
      this.y = under.y;
      if (!w.groundAt(this.to, under.y + 2)) this.to = under.x;
    }
    if (d.go.doom) this.open([{ rot: d.go.doom, x: this.to, delay: 0, dir: 1 }], d.go.time);
    else this.marks = [];
    this.set('go');
    w.sfx(this.kind === 'maggot' ? 'squelch' : this.kind === 'fly' ? 'buzz' : this.kind === 'spider' ? 'shriek' : 'skitter');
  }

  private travel(w: World, aim: number): void {
    const d = VERMIN[this.kind];
    const k = Math.min(1, this.t / d.go.time);
    const before = this.x;
    // The maggot hauls itself in three heaves; the rest go smoothly.
    const u = d.go.arc ? k : (Math.floor(k * 3) + Math.min(1, ((k * 3) % 1) * 1.8)) / 3;
    this.x = this.from + (this.to - this.from) * Math.min(1, u);
    if (this.kind === 'spider') {
      const [l, r] = this.ring as [number, number];
      const side = this.from < (l + r) / 2 ? -1 : 1;
      const wall = side < 0 ? l + 34 : r - 34;
      const rise = Math.min(1, Math.max(0, (k - 0.21) / 0.21));
      const across = Math.min(1, Math.max(0, (k - 0.44) / 0.36));
      const drop = Math.max(0, (k - 0.8) / 0.2);
      this.x = this.from + (wall - this.from) * Math.min(1, k / 0.26) + (this.to - wall) * across;
      const high = d.go.arc * (rise - drop * drop);
      if (!drop) this.stride += Math.hypot(high - this.climb, this.x - before);
      this.climb = high;
      const ontoWall = Math.min(1, Math.max(0, (k - 0.23) / 0.12));
      const ontoWeb = Math.min(1, Math.max(0, (k - 0.40) / 0.12));
      this.bank = -side * Math.PI / 2 * (ontoWall + ontoWeb) * Math.max(0, 1 - drop * 2);
      this.facing = side;
    } else if (this.kind === 'fly') {
      const [l, r] = this.ring as [number, number];
      const swoop = Math.sin(k * Math.PI * 2) * 56;
      this.x = Math.max(l + 36, Math.min(r - 36, this.x + swoop));
      if (Math.abs(this.x - before) > 0.1) this.facing = Math.sign(this.x - before);
    }
    if (Math.floor(this.t * 5) !== this.skit) {
      this.skit = Math.floor(this.t * 5);
      if (this.kind === 'spider') w.sfx('skitter');
    }
    if (k < 1) return;
    this.x = this.to;
    this.climb = this.bank = 0;
    this.facing = aim < this.x ? -1 : 1;
    if (d.go.doom) {
      // It lands as the blow: the mark was shown for the whole of the leap.
      this.set('cast');
      w.shake(0.45);
    } else this.attack(w, aim);
  }

  protected attack(w: World, aim: number): void {
    this.sprang = false;
    this.going = false;
    this.facing = aim < this.x ? -1 : 1;
    this.turn++;
    this.marks = [];
    const art = this.arts!.perform(this, w, aim);
    this.tell = art.tell;
    this.length = art.length;
    this.set('tell');
    w.sfx(this.kind === 'cricket' ? 'chirr' : this.kind === 'maggot' ? 'squelch' : 'hiss');
  }

  lights(out: Light[]): void {
    if (this.dead) return;
    out.push([this.x, this.y - VERMIN[this.kind].height * 0.6 - this.lift(), 84, this.state === 'tell' ? 1 : 0.8]);
    this.markLights(out);
  }

  private frame(time: number): number {
    const P = SHEET.pose;
    if (this.state === 'cast' && this.going && !this.dead) return P.go[0] + Math.floor(this.ran / 7) % P.go[1];
    const step = (p: readonly number[], u: number) => p[0]! + Math.max(0, Math.min(p[1]! - 1, Math.floor(u * p[1]!)));
    if (this.dead) return step(P.death, this.t / (TIMING.death * 0.8));
    switch (this.state) {
      case 'tell': return step(P.tell, this.t / this.tell);
      case 'cast': return P.cast[0] + (Math.floor(this.t * 7) % P.cast[1]);
      case 'go':
        if (this.kind === 'spider') return P.go[0] + (this.t / VERMIN.spider.go.time < 0.93 ? 1 : 2);
        return VERMIN[this.kind].go.arc ? step(P.go, this.t / VERMIN[this.kind].go.time) : P.go[0] + (Math.floor(this.t * 7) % P.go[1]);
      case 'roar': return P.roar[0];
      default: return P.idle[0] + (Math.floor(time * (this.kind === 'fly' ? 14 : 5) + this.phase) % P.idle[1]);
    }
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    const C = SHEET.cell;
    const g = r.ctx;
    const up = this.lift();
    const X = Math.round(this.x - camX + (this.state === 'roar' ? Math.sin(this.t * 70) * 1.4 : 0));
    const Y = Math.round(this.y - camY - up) + 2;
    if (this.kind === 'spider' && this.state === 'go') {
      // Two travel strands at the inverted claw planes. The far feet sit five pixels deeper.
      const k = this.t / VERMIN.spider.go.time;
      const top = Math.round(this.y - camY - VERMIN.spider.go.arc) + 2 - 2 * WIDOW_PIVOT;
      const left = Math.round(this.ring[0]! - camX), right = Math.round(this.ring[1]! - camX);
      const taut = Math.max(0, Math.min(1, (k - 0.2) * 6, (1 - k) * 6));
      g.fillStyle = '#cbd9e4';
      g.globalAlpha = 0.52 * taut;
      g.fillRect(left, top, right - left, 1);
      g.globalAlpha = 0.27 * taut;
      g.fillRect(left, top + 5, right - left, 1);
      g.globalAlpha = 0.6;
      if (k > 0.8) g.fillRect(X, top, 1, Math.max(0, Y - 56 - top));
      g.globalAlpha = 1;
    }
    if (up > 6 && !this.dead) {
      const k = Math.max(0.25, 1 - up / 260);
      g.fillStyle = '#0a0710';
      g.globalAlpha = 0.5 * k;
      for (let j = -3; j <= 3; j++) {
        const q = 40 * k * Math.sqrt(1 - (j / 4) ** 2);
        g.fillRect(Math.round(X - q), Math.round(this.y - camY) + j, Math.round(q * 2), 1);
      }
      g.globalAlpha = 1;
    }
    if (bodies) {
      const f = this.frame(time);
      g.save();
      g.translate(X, Y);
      const climbing = this.kind === 'spider' && this.state === 'go';
      const moving = (this.state === 'hunt' || this.state === 'cast') && this.going && !this.dead;
      if (climbing) {
        g.translate(0, -WIDOW_PIVOT);
        g.rotate(this.bank);
        g.translate(0, WIDOW_PIVOT);
      } else if (moving && this.twitch) {
        g.scale(1 + this.twitch * 0.42, 1 - this.twitch * 0.67);
      }
      g.scale(this.facing, 1);
      if (this.flash > 0) g.globalAlpha = 0.6;
      if (this.dead && this.t > TIMING.death - 0.5) g.globalAlpha = Math.max(0, (TIMING.death - this.t) / 0.5);
      const gait = gaitOf(this.kind);
      const leap = this.state === 'go' && (this.kind === 'cricket' || this.kind === 'fly') ? this.kind : null;
      if (leap && runs && !this.dead) {
        const wing = FLIGHT[leap];
        const frame = Math.floor(this.t * wing.beat * RUN_FRAMES) % RUN_FRAMES;
        g.drawImage(runs, frame * C.w, wing.row * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
      } else if (this.flight && runs && !this.dead) {
        g.translate(0, -48);
        g.rotate(this.flight.pitch);
        g.drawImage(runs, wingFrame(this.flight) * C.w, FLIGHT[this.flight.kind].row * C.h, C.w, C.h, -C.x, 48 - C.y, C.w, C.h);
      } else if (this.kind === 'spider' && (moving || (climbing && this.t < VERMIN.spider.go.time * 0.8)) && gait && runs) {
        const phase = this.stride / gait.cycle;
        const index = Math.floor((phase - Math.floor(phase)) * SHEET.stride.length * RUN_FRAMES);
        const row = SHEET.stride[Math.floor(index / RUN_FRAMES)]!;
        g.drawImage(runs, (index % RUN_FRAMES) * C.w, row * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
      } else if (moving && gait && runs) g.drawImage(runs, runFrame(gait, this.ran) * C.w, gait.row * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
      else g.drawImage(bodies, (f % C.cols) * C.w, (VERMIN[this.kind].row * 2 + Math.floor(f / C.cols)) * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
      g.restore();
    }
    this.drawMarks(r, camX, camY);
  }
}

type Path = readonly (readonly [number, number])[];
/** Frozen, so it is not told to the other players (net/pack.ts): they get the segments it leads to. */
const trail = (p: (readonly [number, number])[]): Path => Object.freeze(p.slice(0, 180));

/** The Thousand-Legged King: a head that runs, and everything it drags behind. */
/** Where each length of the king lies as he stands: px ahead of his feet and over the line he crawls on, head first. */
export const STANCE: readonly (readonly [ahead: number, up: number])[] = (() => {
  const fine: [number, number][] = [];
  const P = KING.stance as readonly (readonly [number, number])[];
  for (let i = 0; i < P.length - 1; i++) {
    const [a, b, c, d] = [P[Math.max(0, i - 1)]!, P[i]!, P[i + 1]!, P[Math.min(P.length - 1, i + 2)]!];
    for (let k = 0; k < 24; k++) {
      const u = k / 24;
      const on = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3);
      fine.push([on(0), on(1)]);
    }
  }
  const out: [number, number][] = [fine[0]!];
  let d = 0;
  for (let i = 1; i < fine.length && out.length < KING.segments; i++) {
    d += Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]);
    if (d >= out.length * KING.gap) out.push(fine[i]!);
  }
  while (out.length < KING.segments) out.push([out.at(-1)![0] - KING.gap, out.at(-1)![1]]);
  return out;
})();

/** The sheet column for a length pointing along (ahead, down), and whether it has doubled back and is drawn turned. */
export function kingTurn(ahead: number, down: number): [col: number, turned: boolean] {
  const { angles, from, step } = SHEET.part;
  const col = Math.round(((Math.atan2(down, ahead) * 180) / Math.PI - from) / step);
  if (col >= 0 && col < angles) return [col, false];
  return [Math.max(0, Math.min(angles - 1, Math.round(((Math.atan2(down, -ahead) * 180) / Math.PI - from) / step))), true];
}

/** The sheet row of the king's `i`th length: `step` counts his feet, `open` is his belly. */
export function kingRow(i: number, step: number, open: boolean, biting: boolean): number {
  const name = i === 0 ? (biting ? 'bite' : 'head')
    : i === KING.segments - 1 ? 'tail'
      : i <= KING.hood ? 'neck'
        : i <= KING.belly ? (open ? `maw${(step + i) % 2}` : `torso${(step + i) % 4}`)
          : i < KING.thin ? `back${(step + i) % 4}` : `thin${((step + i) % 2) * 2}`;
  return (SHEET.part.rows as readonly string[]).indexOf(name);
}

export class Centipede extends Vermin {
  /** x, y of each segment from the head back: sent whole to the other players, so all see the same coils. */
  segs: number[] = [];
  /** Where the wanderer is: the segment nearest them is the one a blade can reach. Each game sets it for itself. */
  near = { x: 0, y: 0 };
  private way = 1;
  private hop = 0;
  private dug = 0;
  private scuttle = 0;
  private path: Path = trail([]);

  constructor(x: number, y: number, rng: Rng) {
    super('centipede', x, y, rng);
    for (let i = 0; i < KING.segments; i++) this.segs.push(x + STANCE[i]![0] * -1, y - KING.ride - STANCE[i]![1] * 0.3);
  }

  override hurtbox(): Box | null {
    if (this.dead || !this.awake) return null;
    let best: Box | null = null;
    let d = Infinity;
    for (let i = 0; i < this.segs.length; i += 2) {
      const x = this.segs[i]!;
      const y = this.segs[i + 1]!;
      if (y > this.y + 4) continue;
      const k = Math.hypot(x - this.near.x, y - this.near.y);
      if (k < d) {
        d = k;
        best = i / 2 <= KING.belly ? { x: x - 22, y: y - 18, w: 44, h: 36 } : { x: x - 16, y: y - 15, w: 32, h: 34 };
      }
    }
    return best;
  }

  override attackBox(target?: Box): Box | null {
    if (this.state !== 'rush') return super.attackBox(target);
    if (this.dead || this.spent || this.stunT > 0) return null;
    const [w, h] = KING.rush.box;
    const box = { x: this.x - w / 2, y: this.y - h, w, h };
    if (target && !overlap(box, target)) return null;
    this.damage = KING.rush.damage;
    if (target) this.spent = true;
    return box;
  }
  protected override since(): number {
    return this.state === 'leap' ? this.t - this.tell : super.since();
  }
  protected override get grounded(): boolean {
    return !['rear', 'rush', 'leap'].includes(this.state);
  }

  /** Runs, then leaps, then runs from the other side. */
  protected override setOff(w: World, aim: number): void {
    this.hop++;
    this.spent = false;
    this.marks = [];
    const [l, r] = this.ring as [number, number];
    this.way = this.x < aim ? 1 : -1;
    this.facing = this.way;
    if (this.hop % 2) {
      this.to = this.way > 0 ? r - TIMING.margin - 20 : l + TIMING.margin + 20;
      this.set('rear');
      w.sfx('hiss');
      return;
    }
    // Down into the sand; out under your feet, and down again past you.
    const inside = (x: number) => Math.max(l + 60, Math.min(r - 60, x));
    this.from = inside(aim);
    this.to = inside(aim + this.way * 150);
    if (Math.abs(this.to - this.from) < 90) this.to = this.from - this.way * 150;
    const { under, time } = KING.leap;
    this.open([{ rot: 'breach', x: this.from, delay: 0, dir: 1 }, { rot: 'breach', x: this.to, delay: time, dir: 1 }], under);
    this.dug = this.x;
    this.set('leap');
    w.sfx('skitter');
    w.sfx('crumble');
  }

  override update(dt: number, w: World): void {
    if (!this.dead && this.awake && !this.grounded) {
      this.t += dt;
      this.flash = Math.max(0, this.flash - dt);
      this.run(dt, w);
    } else super.update(dt, w);
    this.shape(dt, w);
  }

  private run(dt: number, w: World): void {
    // Its feet, all the while.
    if ((this.scuttle -= dt) <= 0) {
      this.scuttle = this.state === 'rush' ? 0.11 : 0.2;
      w.sfx('skitter');
    }
    const aim = w.player.x + w.player.w / 2;
    if (this.state === 'rear') {
      if (this.t < KING.rush.rear * TIMING.rageTell ** this.rage) return;
      this.set('rush');
      w.shake(0.3);
    } else if (this.state === 'rush') {
      this.x += this.way * (KING.rush.speed + this.rage * KING.rush.rage) * dt;
      if ((this.to - this.x) * this.way > 0) return;
      this.x = this.to;
      w.shake(0.4);
      w.sfx('slam');
      this.attack(w, aim);
    } else {
      this.beat(w);
      if (this.t < this.tell + KING.leap.time + 0.55) return;
      this.x = this.to;
      this.attack(w, aim);
    }
  }

  /** Where the head is now, and the body after it. */
  private shape(dt: number, w: World): void {
    const floor = this.y - KING.ride;
    if (this.state === 'leap' || this.state === 'rush') {
      let head: [number, number] = [this.x, floor + 2];
      if (this.state === 'rush') {
        // He falls forward into the run, and what stood comes down after him.
        const up = Math.max(0, 1 - this.t / KING.rush.fall) ** 2;
        head = [this.x + this.way * STANCE[0]![0] * up, floor + 2 - STANCE[0]![1] * 1.1 * up];
        const sink = Math.min(1, dt * 7);
        this.path = trail(this.path.map(([x, y]) => [x, y + (floor - y) * sink] as const));
      }
      if (this.state === 'leap') {
        const u = (this.t - this.tell) / KING.leap.time;
        const k = this.t / this.tell;
        // It pours itself into the ground where it stood, waits beneath the mark, and comes up through it.
        if (u < 0) head = k < 0.6 ? [this.dug + this.way * k * 70, floor + k * 150] : [this.from, floor + 96];
        else head = [this.from + (this.to - this.from) * u, floor + 24 - Math.sin(Math.min(1.5, u) * Math.PI) * (KING.leap.height + 24)];
      }
      this.follow(head, floor);
      return;
    }
    if (!this.dead && this.state === 'cast' && this.going) {
      this.follow([this.x, floor - 6 - Math.sin(this.t * 18) * 5], floor);
      return;
    }
    // At rest he stands: hood and belly upright, swaying like something smelling the air, and the rest of him behind.
    const up = this.dead ? 0.12 : this.state === 'dormant' ? 0.3 : this.state === 'rear' ? 1.1 : this.state === 'cast' ? 0.86 : 1;
    const [l, r] = (this.ring[1] ? this.ring : [this.x - 400, this.x + 400]) as [number, number];
    const e = Math.min(1, dt * 9);
    for (let i = 0; i < KING.segments; i++) {
      const [ahead, high] = STANCE[i]!;
      const k = Math.max(0, 1 - i / (KING.belly + 1));
      const sway = w.reduced ? 0 : Math.sin(w.time * 1.9 + i * 0.45) * 6 * k;
      const lunge = (this.state === 'cast' ? 26 : this.state === 'tell' || this.state === 'rear' ? -14 : 0) * k * k;
      // Fallen, he is as long as he ever was: what stood lies out in front.
      const lie = this.dead ? (KING.belly + 1 - i) * 9 * Math.min(1, k * 9) : 0;
      let x = this.x + this.facing * (ahead + lunge + lie) + sway;
      // Against a wall the tail doubles back over itself.
      if (x < l + 14) x = l + 14 + (l + 14 - x);
      if (x > r - 14) x = r - 14 - (x - (r - 14));
      const breath = w.reduced ? 0 : i > KING.belly ? Math.sin(w.time * 4 - i * 0.8) * 2.2 : Math.sin(w.time * 2.2 + i * 0.3) * 1.6;
      const y = floor - high * up + breath;
      this.segs[i * 2] = this.segs[i * 2]! + (x - this.segs[i * 2]!) * e;
      this.segs[i * 2 + 1] = this.segs[i * 2 + 1]! + (y - this.segs[i * 2 + 1]!) * e;
    }
    // The next run's trail begins from how it lies.
    this.path = trail(Array.from({ length: KING.segments }, (_, i) => [this.segs[i * 2]!, this.segs[i * 2 + 1]!] as const));
  }

  /** The body goes where the head went. */
  private follow(head: readonly [number, number], floor: number): void {
    const path = (this.path = trail([head, ...this.path]));
    let d = 0;
    let i = 0;
    for (let p = 1; p < path.length && i < KING.segments; p++) {
      const a = path[p - 1]!;
      const b = path[p]!;
      const step = Math.hypot(a[0] - b[0], a[1] - b[1]);
      // A jump beneath the sand is no distance: the body is fed through after it.
      const len = step > 60 ? 0.01 : step;
      for (; i < KING.segments && i * KING.gap <= d + len; i++) {
        const k = len ? Math.max(0, i * KING.gap - d) / len : 0;
        this.segs[i * 2] = a[0] + (b[0] - a[0]) * k;
        this.segs[i * 2 + 1] = a[1] + (b[1] - a[1]) * k;
      }
      d += len;
    }
    // What the trail does not reach draws up behind the last that it does.
    for (; i < KING.segments; i++) {
      const px = this.segs[i * 2 - 2] ?? head[0];
      const py = this.segs[i * 2 - 1] ?? head[1];
      const x = this.segs[i * 2]!;
      const y = this.segs[i * 2 + 1]!;
      const far = Math.hypot(x - px, y - py) || 1;
      if (far <= KING.gap) continue;
      this.segs[i * 2] = px + ((x - px) / far) * KING.gap;
      this.segs[i * 2 + 1] = Math.min(floor + 96, py + ((y - py) / far) * KING.gap);
    }
  }

  override draw(r: Renderer, camX: number, camY: number, time: number): void {
    const g = r.ctx;
    const P = SHEET.part;
    if (bodies) {
      const top = (VERMIN_KINDS.length - 1) * 2 * SHEET.cell.h;
      g.save();
      // Nothing of it is seen below the sand.
      g.beginPath();
      g.rect(0, 0, r.w, Math.round(this.y - camY) + 3);
      g.clip();
      if (this.dead && this.t > TIMING.death - 0.6) g.globalAlpha = Math.max(0, (TIMING.death - this.t) / 0.6);
      else if (this.flash > 0) g.globalAlpha = 0.7;
      const pace = this.state === 'rush' || (this.state === 'cast' && this.going) ? 26 : this.state === 'leap' ? 20 : 8;
      // His belly comes unstitched when he means it, and stays so from his second rage.
      const open = !this.dead && (this.rage > 1 || ['tell', 'cast', 'rear', 'rush', 'leap', 'roar'].includes(this.state));
      for (let i = KING.segments - 1; i >= 0; i--) {
        const x = this.segs[i * 2]!;
        const y = this.segs[i * 2 + 1]!;
        if (y > this.y + 60) continue;
        // Which way this one points: toward the one before it, or for the head away from the one behind.
        const j = i ? i - 1 : 1;
        const s = i ? 1 : -1;
        let ax = (this.segs[j * 2]! - x) * s * this.facing;
        const ay = (this.segs[j * 2 + 1]! - y) * s;
        if (Math.abs(ax) < 0.5 && Math.abs(ay) < 0.5) ax = 1;
        const [col, turned] = kingTurn(ax, ay);
        const biting = this.state === 'rush' || this.state === 'cast' || (this.state === 'tell' && Math.floor(time * 12) % 2 === 0);
        const row = kingRow(i, Math.floor(time * pace), open, biting);
        const shake = this.dead ? Math.sin(this.t * 60 + i) * 2 * Math.max(0, 1 - this.t) : 0;
        g.save();
        g.translate(Math.round(x - camX + shake), Math.round(y - camY));
        g.scale(turned ? -this.facing : this.facing, 1);
        g.drawImage(bodies, col * P.size, top + row * P.size, P.size, P.size, -P.size / 2, -P.size / 2, P.size, P.size);
        g.restore();
      }
      g.restore();
    }
    this.drawMarks(r, camX, camY);
  }

  override lights(out: Light[]): void {
    if (this.dead) return;
    out.push([this.segs[0]!, this.segs[1]!, 88, 1]);
    for (const i of [5, 11, 16]) if (this.segs[i * 2 + 1]! < this.y) out.push([this.segs[i * 2]!, this.segs[i * 2 + 1]!, 46, 0.6]);
    this.markLights(out);
  }
}

/** The pit (T-146): unseen, and never struck. It throws more, and sooner, the deeper the bout. */
export class Pit extends Rotten {
  readonly kind = 'pit';
  /** How deep (0–6) and whether the bout is on: the Colosseum sets both. */
  depth = 0;
  on = false;
  /** The champion's art is in the air: the pit waits its turn (T-153). The Colosseum says so each frame. */
  hold = false;
  private n = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, 1, 'wait');
  }
  protected since(): number {
    return this.state === 'throw' ? this.t - this.tell : -9;
  }
  hurtbox(): Box | null {
    return null;
  }
  hit(): boolean {
    return false;
  }
  update(dt: number, w: World): void {
    this.t += dt;
    const p = PIT[Math.min(PIT.length - 1, this.depth)]!;
    if (!this.on || !p.throws.length) {
      this.marks = [];
      this.set('wait');
      return;
    }
    if (this.state === 'wait') {
      // One threat at a time (T-153): while the champion's art is in the air the crowd holds its arm, though not for ever.
      if (this.t < p.every || !w.playerActive || (this.hold && this.t < p.every * PIT_PATIENCE)) return;
      this.ring = walls(w, this.x, this.y);
      this.open(pitVolley(p.throws[this.n % p.throws.length]!, this.n, w.player.x + w.player.w / 2, this.ring[0]!, this.ring[1]!), PIT_TELL);
      this.n++;
      this.set('throw');
      w.sfx('cheer');
      return;
    }
    if (this.t > this.tell) this.beat(w);
    if (this.t >= this.tell + this.length) {
      this.marks = [];
      this.set('wait');
    }
  }
  draw(r: Renderer, camX: number, camY: number): void {
    this.drawMarks(r, camX, camY);
  }
  override lights(out: Light[]): void {
    this.markLights(out);
  }
}

export const VERMIN_FOES: readonly FoeRegistryEntry[] = Object.freeze([
  ...VERMIN_KINDS.map((kind) =>
    Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind }), create: (x, y, ctx) => (kind === 'centipede' ? new Centipede(x, y, ctx.rng) : new Vermin(kind, x, y, ctx.rng)) })),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'pit' }), create: (x, y, ctx) => new Pit(x, y, ctx.rng) }),
]);

