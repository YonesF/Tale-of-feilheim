/**
 * The wardens of Stjernheim. Each foe has two moves told apart by their light, and every move runs the same way:
 * `warn` draws the exact boxes that will hurt, `strike` makes them live with the aim already locked, `rest` leaves the
 * foe open. An elite follows one move with its other, and that one is warned in full as well.
 */
import { Foe, walk } from './foes.ts';
import { overlap, type Box, type Light, type World } from './types.ts';
import type { FoeRegistryEntry } from './registry.ts';
import type { Renderer } from '../engine/core.ts';
import { moveBody, PHYS, type Body } from '../engine/physics.ts';
import type { Rng } from '../engine/rng.ts';
import { STARS as D } from '../data/stjernheim.ts';
import { drawStar } from '../world/star-art.ts';

export type StarKind = keyof typeof D.hp;
export type Move =
  | 'ring' | 'slam' | 'constellation' | 'nova' | 'ray' | 'flare' | 'dive' | 'well' | 'spines' | 'lance' | 'shatter' | 'fall';
export type Point = readonly [number, number];

export const STARLIGHT = ['#fff4d0', '#6fe3ff', '#b79bff', '#ff8fc7'] as const;
const EMBERS = ['#fff4d0', '#ffd27a', '#ff8fc7'] as const;

const MOVES: Record<StarKind, readonly Move[]> = {
  sentry: ['ring', 'slam'],
  acolyte: ['constellation', 'nova'],
  lensbearer: ['ray', 'flare'],
  cometling: ['dive'],
  umbral: ['spines', 'well'],
  prismknight: ['lance', 'shatter'],
  starfall: ['fall'],
  wanderstar: [],
};
const BODY: Record<StarKind, Point> = {
  sentry: [18, 26],
  acolyte: [14, 26],
  lensbearer: [14, 24],
  cometling: [14, 14],
  umbral: [24, 20],
  prismknight: [20, 30],
  starfall: [1, 1],
  wanderstar: [12, 12],
};
/** Two star figures, as offsets from the floor beneath the wanderer: the cup is jumped, the arch is stood under. */
export const FIGURES: readonly (readonly Point[])[] = [
  [[-60, -46], [-34, -15], [0, -8], [34, -15], [60, -46]],
  [[-48, -4], [-34, -32], [0, -46], [34, -32], [48, -4]],
];

/** A disc as three slabs, so a box is enough to test against it and the corners stay honest. */
export function disc(x: number, y: number, r: number): Box[] {
  return [
    { x: x - r, y: y - r * 0.4, w: 2 * r, h: r * 0.8 },
    { x: x - r * 0.76, y: y - r * 0.7, w: r * 1.52, h: r * 1.4 },
    { x: x - r * 0.4, y: y - r * 0.94, w: r * 0.8, h: r * 1.88 },
  ];
}

/** Boxes strung along a line. */
export function strung(a: Point, b: Point, size: number, step = 6): Box[] {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
  return Array.from({ length: n + 1 }, (_, i) => ({
    x: a[0] + ((b[0] - a[0]) * i) / n - size / 2,
    y: a[1] + ((b[1] - a[1]) * i) / n - size / 2,
    w: size,
    h: size,
  }));
}

/** The floor beneath a point, or null when there is none within reach. */
export function floorUnder(w: World, x: number, y: number, reach = 96): number | null {
  const top = Math.floor((y - 1) / 16) * 16;
  for (let d = 0; d <= reach; d += 16) if (w.groundAt(x, top + d + 1) && !w.solidAt(x, top + d - 8)) return top + d;
  return null;
}

/** How far a straight line runs before it meets stone. */
export function reachOf(w: World, x: number, y: number, dx: number, dy: number, max: number): number {
  for (let d = 4; d < max; d += 4) if (w.solidAt(x + dx * d, y + dy * d)) return d - 4;
  return max;
}

/** Draws the wanderer toward x, stopping at walls. Slower than a run, so running away always works. */
export function drag(w: World, toX: number, speed: number, dt: number): void {
  const p = w.player;
  const dx = toX - (p.x + p.w / 2);
  if (!w.playerActive || Math.abs(dx) < 3) return;
  const step = Math.sign(dx) * speed * dt;
  const edge = (step > 0 ? p.x + p.w : p.x) + step;
  if (!w.solidAt(edge, p.y + 1) && !w.solidAt(edge, p.y + p.h / 2) && !w.solidAt(edge, p.y + p.h - 2)) p.x += step;
}

export class Star extends Foe {
  readonly kind: string;
  readonly base: StarKind;
  readonly elite: boolean;
  move: Move;
  /** Where the locked aim points (px). For a line, `from` to `to`. */
  from: Point = [0, 0];
  to: Point = [0, 0];
  /** Which of the two figures the acolyte draws next. */
  figure = 0;
  /** How many spines have ground to grow from, or the clear length of a lane. */
  span = 0;
  reduced = false;
  /** The chained move of an elite is under way, so the next thing is rest. */
  chained = false;
  readonly b: Body;
  /** Where it was placed (px). */
  readonly home: Point;
  private turn = 0;
  private poise = 0;
  private reel = 0;
  private clock = 0;
  private turned = 0;

  constructor(kind: StarKind, x: number, y: number, rng: Rng, elite = false) {
    super(x, y, rng, D.hp[kind] * (elite ? D.elite.hp : 1), 'seek');
    this.base = kind;
    this.elite = elite;
    this.damage = D.damage[kind] + (elite ? 1 : 0);
    this.kind = elite ? `${kind}-elite` : kind;
    this.move = MOVES[kind][0] ?? 'fall';
    const [w, h] = BODY[kind];
    this.b = { x: x - w / 2, y: y - h, w, h, vx: 0, vy: 0, grounded: true };
    this.home = [x, y];
    if (kind === 'cometling') this.y -= D.dive.height - 10;
  }

  /** Steps out of the light a moment before it may act or be struck (the trials). */
  appear(): void {
    this.set('appear');
  }

  hurtbox(): Box | null {
    if (this.dead || this.base === 'starfall' || this.state === 'appear' || this.state === 'vanish') return null;
    const [w, h] = BODY[this.base];
    const lift = this.base === 'acolyte' ? D.hover - 6 : 0;
    return { x: this.x - w / 2, y: this.y - h - lift, w, h: h + (lift ? 6 : 0) };
  }

  /** The knight's shield holds until it has struck. */
  get guarded(): boolean {
    return this.base === 'prismknight' && this.state !== 'strike' && this.state !== 'rest';
  }

  get warnTime(): number {
    return D[this.move].warn;
  }
  get strikeTime(): number {
    if (this.move === 'ring') return D.ring.out + D.ring.hang + D.ring.back;
    if (this.move === 'dive') return D.dive.max;
    if (this.move === 'spines') return D.spines.every * (D.spines.count - 1) + D.spines.live;
    return D[this.move].strike;
  }

  /** The boxes that hurt. While warning these are where the blow will fall, in full. */
  zones(): Box[] {
    const live = this.state === 'strike' || this.state === 'burn';
    const f = this.facing;
    const { x, y } = this;
    switch (this.move) {
      case 'ring': {
        const { size, low, out, hang, back } = D.ring;
        if (!live) return [{ x: f > 0 ? x : x - this.span - size / 2, y: y - low - size / 2, w: this.span + size / 2, h: size }];
        const t = this.t;
        const k = t < out ? 1 - (1 - t / out) ** 2 : t < out + hang ? 1 : 1 - ((t - out - hang) / back) ** 2;
        return [{ x: x + f * this.span * Math.max(0, k) - size / 2, y: y - low - size / 2, w: size, h: size }];
      }
      case 'slam':
        return [{ x: x - D.slam.reach, y: y - D.slam.height, w: D.slam.reach * 2, h: D.slam.height }];
      case 'constellation': {
        const pts = this.points();
        return pts.slice(1).flatMap((p, i) => strung(pts[i]!, p, D.constellation.thick, D.constellation.step));
      }
      case 'nova':
        return disc(x, y - 16, D.nova.radius);
      case 'flare':
        return disc(x, y - 14, D.flare.radius);
      case 'well':
        return [{ x: x - D.well.radius, y: y - D.well.height, w: D.well.radius * 2, h: D.well.height }];
      case 'ray':
        return strung(this.from, this.to, D.ray.thick);
      case 'dive': {
        const { size, craterW, craterH } = D.dive;
        if (this.state === 'burn') return [{ x: x - craterW / 2, y: y - craterH, w: craterW, h: craterH }];
        if (live) return [{ x: x - size / 2, y: y - size, w: size, h: size }];
        return [...strung(this.from, this.to, size, 9), { x: this.to[0] - craterW / 2, y: this.to[1] - craterH, w: craterW, h: craterH }];
      }
      case 'spines': {
        const { first, step, every, live: up, width, height } = D.spines;
        return Array.from({ length: this.span }, (_, i) => i)
          .filter((i) => !live || (this.t >= i * every && this.t < i * every + up))
          .map((i) => ({ x: x + f * (first + i * step) - width / 2, y: y - height, w: width, h: height }));
      }
      case 'lance': {
        const { width, height } = D.lance;
        if (live) return [{ x: f > 0 ? x : x - width, y: y - height, w: width, h: height }];
        const len = this.span + width;
        return [{ x: f > 0 ? x : x - len, y: y - height, w: len, h: height }];
      }
      case 'shatter': {
        const { speed, size, from, rise, strike } = D.shatter;
        const at = (t: number, up: number): Point => [x + f * (10 + speed * t), y - from - up * t];
        if (!live) return rise.flatMap((up) => strung(at(0, up), at(strike, up), size, 9));
        return rise.map((up) => at(this.t, up)).map(([sx, sy]) => ({ x: sx - size / 2, y: sy - size / 2, w: size, h: size }));
      }
      case 'fall':
        return [{ x: this.to[0] - D.fall.width / 2, y: y - D.fall.height, w: D.fall.width, h: D.fall.height }];
    }
  }

  /** The acolyte's figure, where it was drawn. */
  points(): Point[] {
    return FIGURES[this.figure]!.map(([dx, dy]) => [this.to[0] + dx, this.to[1] + dy] as const);
  }

  override attackBox(target?: Box): Box | null {
    if (this.state !== 'strike' && this.state !== 'burn') return null;
    const zones = this.zones();
    return (target ? zones.find((z) => overlap(z, target)) : zones[0]) ?? null;
  }

  update(dt: number, w: World): void {
    this.reduced = w.reduced;
    this.flash = Math.max(0, this.flash - dt);
    this.poise = Math.max(0, this.poise - dt);
    this.reel = Math.max(0, this.reel - dt);
    this.clock += dt;
    this.turned = Math.max(0, this.turned - dt);
    if (this.dead) {
      this.t += dt;
      this.gone = this.t >= D.fade;
      return;
    }
    if (!w.playerActive && this.state !== 'strike' && this.state !== 'burn') {
      this.b.vx = 0;
      return;
    }
    this.t += dt;
    const px = w.player.x + w.player.w / 2;
    const feet = w.player.y + w.player.h;
    const dx = px - this.x;
    const b = this.b;
    let speed = 0;
    if (this.base === 'wanderstar') this.flee(dx, feet - this.y, w);
    switch (this.state) {
      case 'appear':
        if (this.t >= 0.7) this.set('seek');
        break;
      case 'seek':
        speed = this.seek(dx, feet - this.y, dt, w);
        break;
      case 'vanish':
        if (this.t >= D.nova.vanish) {
          b.x = this.to[0] - b.w / 2;
          b.y = this.to[1] - b.h;
          this.x = this.to[0];
          this.y = this.to[1];
          this.facing = px < this.x ? -1 : 1;
          w.burst(this.x, this.y - 16, 8, STARLIGHT, 60, 3);
          this.set('warn');
          w.sfx('charge');
        }
        break;
      case 'warn':
        // The ray follows the wanderer until it locks, well before it fires.
        if (this.move === 'ray' && this.t < D.ray.lock) this.aimRay(w);
        if (this.move === 'well') drag(w, this.x, D.well.pull, dt);
        if (this.t >= this.warnTime) this.strike(w);
        break;
      case 'strike':
        if (this.move === 'lance') speed = this.t < D.lance.strike ? D.lance.speed : 0;
        if (this.move === 'dive') this.dive(dt, w);
        if (this.state === 'strike' && this.t >= this.strikeTime) this.finish();
        break;
      case 'burn':
        if (this.t >= D.dive.crater) this.finish();
        break;
      case 'link':
        // A crowned comet climbs again before its second dive.
        if (this.base === 'cometling') {
          const up = this.y - D.dive.height * 2 * dt;
          if (!w.solidAt(this.x, up - 15)) this.y = up;
          this.sync();
        }
        if (this.t >= (this.base === 'cometling' ? 0.5 : D.elite.link)) {
          const other = MOVES[this.base].find((m) => m !== this.move) ?? this.move;
          this.begin(other, w);
        }
        break;
      case 'rest':
        if (this.t >= D[this.move].rest) {
          this.chained = false;
          this.set('seek');
        }
        break;
      case 'hurt':
        if (this.t >= D.hurt) this.set('seek');
        break;
    }
    if (this.base === 'cometling') {
      if (this.state === 'seek') this.hover(px, feet, dt, w);
      return;
    }
    if (this.base === 'starfall' || this.state === 'vanish') return;
    if (this.base !== 'wanderstar') {
      if (speed !== 0) b.vx = speed * this.facing;
      else if (this.reel > 0 || this.state === 'hurt') b.vx *= Math.max(0, 1 - 7 * dt);
      else b.vx = 0;
    }
    if (this.base === 'umbral') b.vx = 0;
    if (this.base === 'wanderstar' && !b.grounded) {
      // In the air it keeps its way, so a hop carries it on and over a step.
      b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * dt);
      moveBody(b, dt, w.map);
    } else walk(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
  }

  /** Walks into range and picks the next move. Returns the walking speed. */
  private seek(dx: number, dy: number, dt: number, w: World): number {
    const far = Math.abs(dx);
    if (this.base === 'wanderstar') return 0;
    if (this.base === 'starfall') {
      const reach = Math.abs(w.player.x + w.player.w / 2 - this.home[0]);
      if (reach > D.fall.patch || Math.abs(dy) > D.fall.near) return 0;
      this.begin('fall', w);
      return 0;
    }
    if (far > D.notice.x || Math.abs(dy) > D.notice.y + (this.base === 'cometling' ? D.dive.height : 0)) return 0;
    this.facing = dx < 0 ? -1 : 1;
    if (this.reel > 0 || this.t < 0.16) return 0;
    if (this.base === 'cometling') {
      if (this.t > 0.7 && far < 92 && dy > 24) this.begin('dive', w);
      return 0;
    }
    const move = this.choose(far);
    if (move) {
      this.begin(move, w);
      return 0;
    }
    void dt;
    return D.speed[this.base];
  }

  /** Alternates between its two moves where the distance allows; null to walk closer. */
  private choose(far: number): Move | null {
    const want = MOVES[this.base][this.turn % 2]!;
    switch (this.base) {
      case 'sentry':
        return far <= D.slam.near && want === 'slam' ? 'slam' : far <= D.ring.range ? (want === 'slam' && far > D.slam.near ? null : 'ring') : null;
      case 'acolyte':
        return far <= 112 ? want : null;
      case 'lensbearer':
        return far <= D.flare.near ? 'flare' : 'ray';
      case 'umbral':
        return far <= D.well.near && want === 'well' ? 'well' : far <= 110 ? 'spines' : null;
      case 'prismknight':
        return far <= D.shatter.near ? want : far <= D.lance.far ? 'lance' : null;
      default:
        return null;
    }
  }

  /** Locks the aim and starts the warning. */
  begin(move: Move, w: World): void {
    this.move = move;
    this.turn++;
    const px = w.player.x + w.player.w / 2;
    const feet = w.player.y + w.player.h;
    this.facing = px < this.x ? -1 : 1;
    const f = this.facing;
    this.b.vx = 0;
    let next = 'warn';
    switch (move) {
      case 'ring':
        this.span = reachOf(w, this.x, this.y - D.ring.low, f, 0, D.ring.range);
        break;
      case 'constellation':
        this.figure = 1 - this.figure;
        this.to = [px, floorUnder(w, px, feet) ?? feet];
        break;
      case 'nova': {
        const want = px + f * D.nova.behind;
        const floor = floorUnder(w, want, feet - 8, 32);
        // Never through a wall: a trial's light would shut it out.
        const clear = reachOf(w, px, feet - 12, f, 0, D.nova.behind + 8) >= D.nova.behind + 8;
        this.to = clear && floor !== null && !w.solidAt(want - 8, floor - 20) && !w.solidAt(want + 8, floor - 20) ? [want, floor] : [this.x, this.y];
        next = 'vanish';
        break;
      }
      case 'ray':
        this.aimRay(w);
        break;
      case 'dive': {
        const floor = floorUnder(w, px, feet) ?? feet;
        this.from = [this.x, this.y];
        this.to = [px, floor];
        break;
      }
      case 'spines': {
        const { first, step, count } = D.spines;
        this.span = 0;
        while (this.span < count) {
          const sx = this.x + f * (first + this.span * step);
          if (!w.groundAt(sx, this.y + 3) || w.solidAt(sx, this.y - 8)) break;
          this.span++;
        }
        break;
      }
      case 'lance':
        this.span = reachOf(w, this.x, this.y - 8, f, 0, D.lance.speed * D.lance.strike);
        break;
      case 'fall':
        this.to = [Math.max(this.home[0] - D.fall.patch, Math.min(this.home[0] + D.fall.patch, px)), this.y];
        break;
    }
    this.set(next);
    w.sfx(move === 'ring' || move === 'slam' ? 'metal' : move === 'well' ? 'undertow' : move === 'nova' ? 'dash' : move === 'lance' ? 'blade' : 'chime');
  }

  private aimRay(w: World): void {
    const p = w.player;
    this.facing = p.x + p.w / 2 < this.x ? -1 : 1;
    const x = this.x + this.facing * 9;
    const y = this.y - D.ray.low;
    // Never steeper than a third of the way up, so the beam can always be read and stepped over or under.
    const run = Math.max(24, Math.abs(p.x + p.w / 2 - x));
    const slope = Math.max(-0.5, Math.min(0.5, (p.y + p.h - D.ray.low - y) / run));
    const len = Math.hypot(1, slope);
    const ux = this.facing / len;
    const uy = slope / len;
    const d = reachOf(w, x, y, ux, uy, D.ray.range);
    this.from = [x, y];
    this.to = [x + ux * d, y + uy * d];
  }

  private strike(w: World): void {
    this.set('strike');
    const { x, y } = this;
    switch (this.move) {
      case 'slam':
        w.sfx('slam');
        w.shake(0.1);
        w.burst(x, y - 2, 12, STARLIGHT, 90, 4);
        break;
      case 'well':
        w.sfx('thud');
        w.shake(0.12);
        w.burst(x, y - 18, 16, STARLIGHT, 110, 3);
        break;
      case 'nova':
      case 'flare':
        w.sfx('flare');
        w.burst(x, y - 16, 12, STARLIGHT, 110, 3);
        break;
      case 'ray':
        w.sfx('lightCast');
        w.burst(this.to[0], this.to[1], 7, STARLIGHT, 70, 3);
        break;
      case 'constellation':
        w.sfx('lightCast');
        for (const p of this.points()) w.burst(p[0], p[1], 3, STARLIGHT, 60, 3);
        break;
      case 'fall':
        w.sfx('thud');
        w.burst(this.to[0], y - 3, 12, EMBERS, 100, 4);
        break;
      case 'shatter':
        w.sfx('break');
        w.burst(x + this.facing * 12, y - 14, 8, STARLIGHT, 90, 3);
        break;
      case 'spines':
        w.sfx('spikes');
        break;
      default:
        w.sfx('swing');
    }
  }

  private finish(): void {
    if (this.elite && !this.chained) {
      this.chained = true;
      this.set('link');
    } else this.set('rest');
    this.b.vx = 0;
  }

  private dive(dt: number, w: World): void {
    const [x0, y0] = this.from;
    const [x1, y1] = this.to;
    const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0));
    const k = Math.min(1, (this.t * D.dive.speed) / len);
    this.x = x0 + (x1 - x0) * k;
    this.y = y0 + (y1 - y0) * k;
    void dt;
    if (k < 1 && !w.solidAt(this.x, this.y - 3)) return;
    this.sync();
    this.set('burn');
    w.sfx('thud');
    w.shake(0.07);
    w.burst(this.x, this.y - 2, 12, EMBERS, 95, 4);
  }

  private hover(px: number, feet: number, dt: number, w: World): void {
    const near = Math.abs(px - this.x) < D.notice.x && Math.abs(feet - this.y) < D.notice.y + D.dive.height;
    const bob = this.reduced ? 0 : Math.sin(this.clock * 2.4 + this.phase) * 5;
    const tx = near ? px + Math.sin(this.clock * 0.9 + this.phase) * 44 : this.home[0] + Math.sin(this.clock * 0.6 + this.phase) * 20;
    const ty = (near ? feet : this.home[1]) - D.dive.height + bob;
    const step = D.speed.cometling * dt;
    const nx = this.x + Math.max(-step, Math.min(step, tx - this.x));
    const ny = this.y + Math.max(-step, Math.min(step, ty - this.y));
    if (!w.solidAt(nx, this.y - 7)) this.x = nx;
    if (!w.solidAt(this.x, ny - 14) && !w.solidAt(this.x, ny)) this.y = ny;
    this.sync();
  }

  /** The Wandering Star: it only ever runs, and fades when its light is spent. */
  private flee(dx: number, dy: number, w: World): void {
    const b = this.b;
    if (this.state === 'seek') {
      if (Math.abs(dx) < D.wander.wake && Math.abs(dy) < 48) {
        this.set('flee');
        w.sfx('chime');
      }
      return;
    }
    if (this.state !== 'flee') return;
    if (this.t >= D.wander.life) {
      // Gone without a kill: nothing is paid, and nothing is taken.
      w.burst(this.x, this.y - 8, 18, STARLIGHT, 60, 3, 0.9);
      w.sfx('soul');
      this.gone = true;
      return;
    }
    if (Math.abs(dx) < 120) this.facing = dx > 0 ? -1 : 1;
    b.vx = Math.abs(dx) < 150 ? this.facing * D.speed.wanderstar : 0;
    const ahead = this.x + this.facing * 14;
    // It never hops out over nothing.
    if (floorUnder(w, this.x + this.facing * 24, this.y, 64) === null && !w.solidAt(ahead, this.y - 6)) b.vx = 0;
    if (b.grounded && b.vx !== 0 && (w.solidAt(ahead, this.y - 6) || Math.abs(dx) < 26)) b.vy = -D.wander.hop;
  }

  private sync(): void {
    this.b.x = this.x - this.b.w / 2;
    this.b.y = this.y - this.b.h;
    this.b.vx = this.b.vy = 0;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    if (this.guarded && dir === -this.facing) {
      // Turned aside: go round it, or wait until it has struck.
      if (this.turned <= 0) {
        this.turned = 0.35;
        w.sfx('clang');
        w.burst(this.x + this.facing * 12, this.y - 16, 5, STARLIGHT, 80, 3);
        w.shove(this.x, 90);
      }
      return false;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.12;
    w.burst(this.x, this.y - 14, 6, STARLIGHT, 70, 3);
    if (this.hp <= 0) {
      this.dead = true;
      this.set('fall');
      w.sfx('break');
      w.burst(this.x, this.y - 14, this.elite ? 26 : 14, STARLIGHT, 105, 3, 0.9);
      const souls = D.souls[this.base] * (this.elite ? D.elite.souls : 1);
      if (souls) w.drop(this.x, this.y - 10, souls, this.elite ? D.elite.flask : D.flask);
      return true;
    }
    if (this.poise <= 0 && !this.elite && (this.state === 'seek' || this.state === 'rest')) {
      this.poise = D.poise;
      this.reel = D.hurt;
      this.b.vx = dir * D.knock;
    }
    return true;
  }

  override stagger(dir: number, vx: number): boolean {
    if (this.dead || this.elite || ['umbral', 'prismknight', 'starfall'].includes(this.base)) return false;
    if (this.state === 'appear' || this.state === 'vanish') return false;
    this.chained = false;
    if (this.base !== 'wanderstar') this.set('hurt');
    this.reel = D.hurt;
    this.b.vx = dir * vx;
    return true;
  }

  override launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy;
    return true;
  }

  override lights(out: Light[]): void {
    if (this.base === 'starfall') {
      if (this.state === 'warn' || this.state === 'strike') out.push([this.to[0], this.y - 10, 40, 0.8]);
      return;
    }
    out.push([this.x, this.y - 14, this.state === 'warn' ? 46 : 34, 0.75]);
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    drawStar(r.ctx, this, camX, camY, (this.reduced ? 0 : time) + this.phase);
  }
}

const KINDS = Object.keys(D.hp) as StarKind[];
/** Foes with a crowned form. */
export const ELITES: readonly StarKind[] = ['sentry', 'acolyte', 'lensbearer', 'cometling', 'umbral', 'prismknight'];
export const STAR_FOES: FoeRegistryEntry[] = [
  ...KINDS.map((kind) => ({ def: { kind }, create: (x: number, y: number, ctx: { rng: Rng }) => new Star(kind, x, y, ctx.rng) })),
  ...ELITES.map((kind) => ({ def: { kind: `${kind}-elite` }, create: (x: number, y: number, ctx: { rng: Rng }) => new Star(kind, x, y, ctx.rng, true) })),
];
