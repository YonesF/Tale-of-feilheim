/**
 * The wretches and their wardens (T-142). One body, nine characters: what differs is in data/wretches.ts and in
 * `onslaught()`, which is pure so the tests can prove that every volley can be walked or jumped out of.
 *
 * Every strike is marked on the ground, as wide as it will hurt, from the first frame of the wind-up, and no mark moves.
 */
import { pressOf } from '../data/arts.ts';
import { BLOWS, BLOW_KEYS, isWarden, WRETCHES, WRETCH_KINDS, WRETCH_SHEET as SHEET, WRETCH_TIMING as TIMING, type Blow, type WretchKind } from '../data/wretches.ts';
import type { Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import type { Rng } from '../engine/rng.ts';
import { Foe } from './foes.ts';
import { chases, edge, follow, footfall, gaitOf, runFrame, standAt, type Climber } from './sprint.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { footing, stride, surfaceNear, wallAt } from './road.ts';
import { overlap, type Box, type Light, type World } from './types.ts';

let sheet: HTMLImageElement | undefined;
let runs: HTMLImageElement | undefined;
/** The baked sheet (scripts/bake-wretches.mjs). */
export function setWretchArt(image: HTMLImageElement, running: HTMLImageElement): void {
  runs = running;
  sheet = image;
}

/** One strike: its box's middle, its floor, and when it lands after the wind-up. */
export interface Hit { blow: Blow; x: number; delay: number }

/** What a wretch does on its `turn`th attack from `x`, with the wanderer at `aim`, `dir` the way to them. */
export function onslaught(kind: Exclude<WretchKind, `${string}-warden`>, turn: number, x: number, aim: number, dir: number): Hit[] {
  const hit = (blow: Blow, at: number, delay = 0): Hit => ({ blow, x: Math.round(at), delay });
  switch (kind) {
    case 'ghoul':
      return [hit('claw', x + dir * 20), hit('claw', x + dir * 34, 0.3)];
    case 'lantern':
      return turn % 2 ? [hit('flame', aim), hit('flame', aim + 36, 0.28), hit('flame', aim - 36, 0.28)] : [0, 1, 2].map((i) => hit('flame', aim + dir * (i - 1) * 34, i * 0.26));
    case 'flayer':
      return [hit('cleave', x + dir * 30)];
    case 'stalker':
      return [hit('stab', x + dir * 22)];
    case 'bloat':
      return [hit('burst', x)];
  }
}

interface Mark extends Hit { y: number; done: boolean }

/** The wardens that change level after you in the ring (T-153). */
const LEAPERS: ReadonlySet<string> = new Set(['ghoul-warden', 'flayer-warden']);

export class Wretch extends Foe implements Climber {
  readonly kind: WretchKind;
  /** Where it was set down (px): a warden's name in the save. */
  readonly origin: number;
  private readonly b: Body;
  private marks: Mark[] = [];
  private turn = 0;
  private poise = 0;
  private stepped = 0;
  private cooldown = 0;
  /** A warden's art: its warning, how long it throws, and how many have come one upon another (T-151). */
  private told = 0;
  private length = 0;
  private chained = 0;
  /** A warden at a run (T-150). */
  private going = false;
  /** It has seen the wanderer and the fight is on: a warden's bar shows. */
  fighting = false;
  /** Fights in a ring (T-146): it never loses sight of you. */
  loose = false;
  /**
   * Following the wanderer onto a ledge or off it (T-153): how long they have stood on another level, the crouch that
   * is left before it jumps, the ledge it jumps to (null: it lets itself down), and the wait before the next.
   */
  heed = 0;
  crouch = 0;
  rise = -1;
  again = 0;

  constructor(kind: WretchKind, x: number, y: number, rng: Rng) {
    super(x, y, rng, WRETCHES[kind].hp, 'roam');
    const d = WRETCHES[kind];
    this.kind = kind;
    this.origin = x;
    this.damage = d.damage;
    this.facing = rng.next() < 0.5 ? -1 : 1;
    this.b = { x: x - d.width / 2, y: y - d.height, w: d.width, h: d.height, vx: 0, vy: 0, grounded: true };
  }

  get warden(): boolean {
    return isWarden(this.kind);
  }
  override get isBoss(): boolean {
    return this.warden;
  }
  private get skulks(): boolean {
    return this.kind === 'stalker' || this.kind === 'stalker-warden';
  }
  private get floats(): boolean {
    return this.kind === 'lantern' || this.kind === 'lantern-warden';
  }
  private get fury(): number {
    return this.warden && this.hp <= this.maxHp / 2 ? TIMING.fury : 1;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'veil') return null;
    const b = this.b;
    return { x: b.x - 2, y: b.y, w: b.w + 4, h: b.h };
  }

  private static box(m: { blow: Blow; x: number; y: number }): Box {
    const { w, h } = BLOWS[m.blow];
    return { x: m.x - w / 2, y: m.y - h, w, h };
  }

  override attackBox(target?: Box): Box | null {
    if (this.state !== 'strike' || this.dead || this.stunT > 0) return null;
    const live = this.marks.filter((m) => this.t >= m.delay && this.t < m.delay + BLOWS[m.blow].live).map(Wretch.box);
    return (target && live.find((b) => overlap(b, target))) ?? live[0] ?? null;
  }

  update(dt: number, w: World): void {
    const d = WRETCHES[this.kind];
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.poise = Math.max(0, this.poise - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.dead) {
      if (this.t > TIMING.dying) this.gone = true;
      return;
    }
    const b = this.b;
    const px = w.player.x + w.player.w / 2;
    const dx = px - this.x;
    const dy = w.player.y + w.player.h - this.y;
    const sees = w.playerActive && (this.loose || (Math.abs(dx) < d.sees[0] && Math.abs(dy) < d.sees[1]));
    let speed = 0;
    const gait = gaitOf(this.kind);
    if (this.state !== 'hunt') this.going = false;
    switch (this.state) {
      case 'roam':
        this.fighting = false;
        speed = d.speed * 0.4 * this.facing;
        if (Math.abs(this.x - this.origin) > TIMING.roam && Math.sign(this.x - this.origin) === this.facing) this.facing = -this.facing;
        if (sees) {
          this.fighting = true;
          this.set('hunt');
          w.sfx(this.warden ? 'roar' : 'rattle');
          if (this.warden) w.shake(0.3);
        }
        break;
      case 'hunt': {
        if (!sees) {
          this.set('roam');
          break;
        }
        this.facing = dx >= 0 ? 1 : -1;
        const gap = Math.abs(dx);
        if (this.pursuit) speed = this.pursuit.velocity(this, dx, dt, w);
        else if (d.keep && gap < d.keep) speed = -this.facing * d.speed;
        // In the ring it closes whenever it is too far to strike, so nothing between its reach and its run is a place to rest (T-153).
        else if (gait && (chases(gait, gap, this.going) || (this.loose && gap >= d.near))) speed = this.facing * (gait.speed + (this.fury < 1 ? gait.rage : 0));
        else if (!gait && gap > d.near * 0.8) speed = this.facing * d.speed;
        // In the ring two wardens go after you onto the ledges, and down again (T-153).
        const level = this.loose && LEAPERS.has(this.kind) ? follow(this, b, dt, w, this.x, this.y, dx, dy) : null;
        if (level !== null) speed = level * d.speed;
        if (this.pursuit && level === null && Math.abs(speed) > d.speed) this.facing = Math.sign(speed);
        this.going = Boolean(gait) && Math.sign(speed) === this.facing && Math.abs(speed) > d.speed;
        // A ledge is no shelter from a warden in the ring: it strikes whatever level you stand on.
        if (gap < d.near && (this.loose || Math.abs(dy) < 40) && this.crouch <= 0 && this.cooldown <= 0 && b.grounded && (!this.warden || this.arts!.clearFor(this))) {
          this.facing = dx >= 0 ? 1 : -1;
          if (this.skulks) {
            this.set('veil');
            w.sfx('dash');
            w.burst(this.x, this.y - 16, 10, [d.color, '#1a1426'], 45, 3, 0.5);
          } else this.mark(w, px);
        }
        break;
      }
      case 'veil':
        if (this.t >= TIMING.veil) {
          // Behind whoever it hunts, if there is floor there; else before them; else where it was.
          const way = w.player.vx ? Math.sign(w.player.vx) : this.facing;
          // On a narrow ledge in the ring there may be no room that far behind you: then closer (T-153).
          // In the ring it steps out on the ledge you stand on (T-153), closer where the ledge is short; only if there is no room at all, on the floor nearby.
          spots: for (const ledge of this.loose ? [true, false] : [false]) for (const near of ledge ? [1, 0.5, 0.25] : [1]) for (const side of [-way, way]) {
            const x = px + side * TIMING.behind * near;
            const y = ledge ? standAt(w, x, w.player.y + w.player.h) : surfaceNear(w, x, w.player.y + w.player.h);
            if (y === null || w.solidAt(x, y - 8) || w.solidAt(x, y - b.h)) continue;
            b.x = x - b.w / 2;
            b.y = y - b.h;
            this.x = x;
            this.y = y;
            break spots;
          }
          b.vx = 0;
          b.vy = 0;
          this.facing = px >= this.x ? 1 : -1;
          w.burst(this.x, this.y - 16, 10, [d.color, '#1a1426'], 45, 3, 0.5);
          this.mark(w, px);
        }
        break;
      case 'tell':
        if (this.t >= (this.warden ? this.told : d.tell * this.fury)) {
          this.set('strike');
          w.sfx(this.kind === 'bloat' ? 'break' : this.floats ? 'flare' : 'swing');
        }
        break;
      case 'strike': {
        if (this.warden) {
          if (this.t < this.length) break;
          const press = pressOf(this.wrath);
          const on = ++this.chained < press.chain;
          if (!on) this.chained = 0;
          this.set(on ? 'hunt' : 'rest');
          break;
        }
        for (const m of this.marks)
          if (!m.done && this.t >= m.delay) {
            m.done = true;
            w.burst(m.x, m.y - 3, this.warden ? 8 : 5, [d.color, '#f6f1e6', '#3c3d4c'], 70, 4, 0.5);
            if (m.blow === 'cleave' || m.blow === 'burst') w.shake(0.22);
            if (m.delay > 0) w.sfx(this.floats ? 'flare' : 'swing');
          }
        if (this.marks.every((m) => this.t >= m.delay + BLOWS[m.blow].live + TIMING.fade)) {
          this.marks = [];
          this.turn++;
          if (this.kind === 'bloat') {
            // It was the blow. Nothing is left to loot.
            this.hp = 0;
            this.dead = true;
            this.gone = true;
            return;
          }
          this.set('rest');
        }
        break;
      }
      case 'rest':
        if (this.t >= d.rest * this.fury * (this.warden ? pressOf(this.wrath).rest : 1)) {
          this.cooldown = 0.15;
          this.set('hunt');
        }
        break;
      case 'hurt':
        if (this.t >= TIMING.hurt) this.set('hunt');
        break;
    }
    if (speed) {
      const ahead = this.x + Math.sign(speed) * (b.w / 2 + 3);
      if (!footing(w, ahead, this.y) || wallAt(w, ahead, this.y)) {
        if (this.state === 'roam') this.facing = -this.facing;
        // At a ledge's end with you elsewhere: down it goes (T-153).
        if (this.loose && LEAPERS.has(this.kind) && this.state === 'hunt') edge(this, b, w, this.x, this.y, speed, dx);
        speed = 0;
        this.going = false;
      }
      b.vx = speed;
    } else if (this.state !== 'hurt') b.vx = 0;
    stride(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    const before = this.stepped;
    this.stepped += Math.abs(b.vx) * dt;
    if (this.going && gait) footfall(w, gait, before, this.stepped, this.x, this.y, this.facing);
  }

  /** Chooses where every strike of the next volley will fall, and shows it. */
  private mark(w: World, aim: number): void {
    if (this.warden) {
      const art = this.arts!.perform(this, w, aim);
      this.told = art.tell;
      this.length = art.length;
      this.set('tell');
      w.sfx(this.floats ? 'kindle' : 'blade');
      return;
    }
    this.marks = onslaught(this.kind as Parameters<typeof onslaught>[0], this.turn, this.x, aim, this.facing).map((h) => ({ ...h, y: surfaceNear(w, h.x, this.y) ?? this.y, done: false }));
    this.set('tell');
    w.sfx(this.floats ? 'kindle' : 'blade');
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    const d = WRETCHES[this.kind];
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.12;
    this.fighting = true;
    if (!this.hp) {
      this.dead = true;
      this.marks = [];
      this.set('dying');
      w.sfx(this.warden ? 'roar' : 'bones');
      if (this.warden) {
        w.stop(0.2);
        w.shake(0.55);
      }
      w.burst(this.x, this.y - d.height / 2, this.warden ? 34 : 14, [d.color, '#cdb894', '#3a2c36'], 100, 4, 1);
      w.drop(this.x, this.y - d.height / 2, d.souls[0] + Math.floor(w.rng.next() * d.souls[1]), d.flask);
      return true;
    }
    w.burst(this.x - dir * 3, this.y - d.height / 2, 5, [d.color, '#cdb894'], 65, 1, 0.5);
    if (this.poise <= 0 && (this.state === 'hunt' || this.state === 'roam' || this.state === 'rest')) this.stagger(dir, TIMING.knock);
    return true;
  }

  /** The heavy ones and the wardens stand firm. */
  override stagger(dir: number, vx: number): boolean {
    if (this.dead || this.warden || this.kind === 'flayer' || this.state === 'veil') return false;
    this.marks = [];
    this.set('hurt');
    this.b.vx = dir * vx;
    this.poise = TIMING.poise;
    return true;
  }

  override lights(out: Light[]): void {
    if (this.dead || this.state === 'veil') return;
    const d = WRETCHES[this.kind];
    if (this.floats) out.push([this.x, this.y - d.height * 0.7, this.warden ? 92 : 62, 0.85]);
    else out.push([this.x, this.y - d.height * 0.8, this.state === 'tell' ? 34 : 16, this.kind === 'stalker' && this.state !== 'tell' ? 0.2 : 0.5]);
    if (this.state === 'tell' || this.state === 'strike') for (const m of this.marks) out.push([m.x, m.y - 8, 30, 0.6]);
  }

  private frame(time: number): number {
    const P = SHEET.pose;
    const d = WRETCHES[this.kind];
    switch (this.state) {
      case 'tell':
        return P.tell[0] + Math.min(P.tell[1] - 1, Math.floor((this.t / (this.warden ? this.told : d.tell * this.fury)) * P.tell[1]));
      case 'strike':
        return P.strike[0] + (this.t < 0.12 ? 0 : 1);
      case 'rest':
      case 'hurt':
        return P.rest[0];
      case 'dying':
        return P.dying[0] + Math.min(P.dying[1] - 1, Math.floor((this.t / TIMING.dying) * P.dying[1]));
      default:
        return P.move[0] + (this.floats || Math.abs(this.b.vx) < 2 ? Math.floor(time * 4 + this.phase) % P.move[1] : Math.floor(this.stepped / 9) % P.move[1]);
    }
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    if (!sheet) return;
    const g = r.ctx;
    const C = this.warden ? SHEET.warden : SHEET.small;
    const row = WRETCH_KINDS.indexOf(this.kind);
    const sy = this.warden ? SHEET.small.h * 5 + (row - 5) * C.h : row * C.h;
    const lift = this.floats ? 5 + Math.round(Math.sin(time * 2 + this.phase) * 2) : 0;
    let alpha = 1;
    if (this.state === 'veil') alpha = Math.max(0, 1 - this.t / 0.16);
    else if (this.kind === 'stalker' && (this.state === 'roam' || this.state === 'hunt')) alpha = 0.34;
    else if (this.dead) alpha = Math.max(0, 1 - this.t / TIMING.dying);
    for (const m of this.marks) this.drawMark(g, m, camX, camY);
    if (alpha > 0) {
      g.save();
      g.translate(Math.round(this.x - camX), Math.round(this.y - camY) + 1 - lift);
      g.scale(this.facing, 1);
      g.globalAlpha = alpha;
      const gait = gaitOf(this.kind);
      const run = this.going && gait && gait.row >= 0 && runs;
      const paint = (): void => {
        if (run) g.drawImage(run, runFrame(gait, this.stepped) * C.w, gait.row * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
        else g.drawImage(sheet!, this.frame(time) * C.w, sy, C.w, C.h, -C.x, -C.y, C.w, C.h);
      };
      paint();
      if (this.flash > 0) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = Math.min(1, this.flash * 9) * alpha;
        paint();
      }
      g.restore();
    }
    if (!this.warden && !this.dead && this.hp < this.maxHp && this.state !== 'veil') {
      const x = Math.round(this.x - camX);
      const y = Math.round(this.y - camY) - WRETCHES[this.kind].height - 12 - lift;
      g.fillStyle = '#18131e';
      g.fillRect(x - 11, y, 22, 4);
      g.fillStyle = WRETCHES[this.kind].color;
      g.fillRect(x - 10, y + 1, Math.ceil((20 * this.hp) / this.maxHp), 2);
    }
  }

  /** The mark on the ground while it is only a threat, then the blow. Both exactly as wide as the box. */
  private drawMark(g: CanvasRenderingContext2D, m: Mark, camX: number, camY: number): void {
    const { w, h, live } = BLOWS[m.blow];
    const x = Math.round(m.x - camX);
    const y = Math.round(m.y - camY);
    const at = this.state === 'tell' ? this.t - WRETCHES[this.kind].tell * this.fury - m.delay : this.t - m.delay;
    const color = WRETCHES[this.kind].color;
    if (at < 0) {
      const whole = WRETCHES[this.kind].tell * this.fury + m.delay;
      const u = Math.max(0, Math.min(1, 1 + at / whole));
      g.fillStyle = '#0b0912';
      g.fillRect(x - w / 2 - 1, y - 2, w + 2, 3);
      g.fillStyle = color;
      g.globalAlpha = 0.45 + 0.55 * u;
      g.fillRect(x - w / 2, y - 1, w, 1);
      for (const s of [-1, 1]) {
        const e = s < 0 ? x - w / 2 : x + w / 2 - 1;
        g.fillRect(e, y - 7, 1, 7);
        g.fillRect(s < 0 ? e : e - 3, y - 7, 4, 1);
      }
      g.globalAlpha = 0.1 + 0.2 * u;
      g.fillRect(x - w / 2, y - Math.round(h * u), w, Math.round(h * u));
      g.globalAlpha = 1;
      g.fillStyle = '#fffbe8';
      const k = Math.round((w / 2) * u);
      g.fillRect(x - k, y - 1, k * 2, 1);
      return;
    }
    const B = SHEET.blow;
    const span = live + TIMING.fade;
    if (at >= span || !sheet) return;
    const f = Math.min(B.frames - 1, Math.floor((at / span) * B.frames));
    g.save();
    g.translate(x, y);
    g.scale(m.x >= this.x ? 1 : -1, 1);
    g.drawImage(sheet, SHEET.small.w * SHEET.frames + f * B.w, BLOW_KEYS.indexOf(m.blow) * B.h, B.w, B.h, -B.x, -B.y, B.w, B.h);
    g.restore();
  }
}

export const WRETCH_FOES: readonly FoeRegistryEntry[] = Object.freeze(
  WRETCH_KINDS.map((kind) => Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind }), create: (x, y, ctx) => new Wretch(kind, x, y, ctx.rng) })),
);
