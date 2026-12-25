/**
 * How the Hollows move (T-176). One small machine for all of them: they wander, they notice, they announce a blow
 * (`tell`), strike, and stand open (`rest`). The way each carries itself comes from its row in data/foes.ts; the keepers
 * at the bottom of the strata draw from a set of arts, each of which marks the ground or the air before it lands.
 */
import { moveBody, type Body, type TileMap } from '../engine/physics.ts';
import type { Sfx } from '../../scripts/sound.ts';
import { foeOf, KEEPERS, POSES, type FoeKind } from './data/foes.ts';
import type { Track } from './net/track.ts';
import type { World } from './world.ts';

export interface Shot { x: number; y: number; vx: number; vy: number; g: number; turn: number; hurt: number; kind: string; life: number; mine: boolean; r: number; pierce: number; hit: Set<number>; gift?: string; eats?: number; color: string; /** With friends (T-180): they have been told of it; it is one of theirs, and only to be seen or stepped out of; whom it follows. */ told?: boolean; far?: boolean; to?: number }
/** A stretch of ground or air that hurts after it has been marked for `warn` seconds. */
export interface Zone { x: number; y: number; w: number; h: number; warn: number; live: number; t: number; hurt: number; kind: string; vx: number; hit: boolean; mine: boolean; color: string; told?: boolean; far?: boolean }
export interface Field {
  readonly w: World;
  readonly t: number;
  /** Middle of the one they hunt, and whether they can be seen at all. */
  readonly me: { readonly x: number; readonly y: number; readonly foot: number; readonly seen: boolean };
  readonly tide: boolean;
  readonly shots: Shot[];
  readonly zones: Zone[];
  readonly power: { readonly hp: number; readonly hurt: number };
  hurt(hearts: number, fromX: number, push: number, eats?: number): boolean;
  /** A blow on a creature that a friend's game moves. */
  passed(q: Foe, n: number, fromX: number, push: number): void;
  touching(x: number, y: number, w: number, h: number): boolean;
  sfx(name: Sfx): void;
  burst(x: number, y: number, n: number, colors: readonly string[], speed?: number, up?: number): void;
  shake(n: number): void;
  spawn(id: string, x: number, y: number): Foe | null;
  /** Cells inside the light, below nought outside. */
  depth(x: number, y: number): number;
  /** The lamp a snuffer is after. */
  lamp(x: number, y: number): { x: number; y: number; snuff(): void } | null;
}
export type State = 'idle' | 'move' | 'tell' | 'act' | 'rest' | 'hurt' | 'die';
let nextFoe = 1;
export class Foe {
  readonly id = nextFoe++;
  readonly k: FoeKind;
  readonly keeper: boolean;
  readonly beast: boolean;
  readonly body: Body;
  px = 0;
  py = 0;
  dir: 1 | -1 = 1;
  st: State = 'idle';
  t = 0;
  life = 0;
  hp: number;
  max: number;
  gone = false;
  awake = false;
  flash = 0;
  stun = 0;
  burn = 0;
  slow = 0;
  /** Which art a keeper is in, and how far. */
  art = '';
  n = 0;
  cool = 0;
  fled = 0;
  /** How near it has come, and for how long it has come no nearer: a Tide does not stand at the foot of a cliff. */
  best = Infinity;
  bored = 0;
  hung = false;
  /** Where a keeper belongs. */
  home: { x: number; y: number; w: number } | null = null;
  private struck = false;
  ax = 0;
  ay = 0;
  private last = '';
  wake: boolean;
  /** Which friend's game moves it, or null while it is ours; its name between games; where it is over there (T-180). */
  far: number | null = null;
  gid = 0;
  heard = 0;
  track: Track | null = null;
  told = false;
  /** It has fallen, and was not only forgotten. By whose hand, if a friend's. */
  felled = false;
  by: number | null = null;
  /** What was dealt to it here that its own game has not heard of yet. */
  owed = 0;
  owedT = 0;
  mark: { gift: string; base: number } | null = null;
  constructor(id: string, x: number, y: number, power: { hp: number }, wake = false) {
    const k = foeOf(id);
    this.k = k;
    this.keeper = k.way === 'keeper';
    this.beast = k.way === 'shy' || k.way === 'graze';
    this.hp = this.max = Math.round(k.hp * power.hp);
    this.body = { x: x - k.w / 2, y: y - k.h, w: k.w, h: k.h, vx: 0, vy: 0, grounded: false };
    this.px = this.body.x;
    this.py = this.body.y;
    this.t = Math.random();
    this.wake = wake;
    if (k.way === 'drop') this.hung = true;
  }
  get x(): number { return this.body.x + this.body.w / 2; }
  get y(): number { return this.body.y + this.body.h / 2; }
  get foot(): number { return this.body.y + this.body.h; }
  get flies(): boolean { return this.k.way === 'fly' || this.k.way === 'drift' || this.k.id === 'gazer' || this.k.id === 'lampeye'; }
  get open(): boolean { return this.st === 'rest' || this.stun > 0; }
  private go(st: State): void { this.st = st; this.t = 0; }
  /** Which picture it shows. */
  frame(): number {
    const p = this.st === 'tell' ? POSES.tell : this.st === 'act' ? POSES.hit : this.st === 'hurt' || this.stun > 0 ? POSES.hurt : this.st === 'die' ? POSES.die : this.st === 'move' ? POSES.move : POSES.idle;
    const each = this.st === 'tell' ? Math.max(0.12, this.k.tell / 2) : this.st === 'act' ? 0.14 : this.st === 'die' ? 0.22 : this.st === 'move' ? Math.min(0.16, 7 / Math.max(20, this.k.speed)) : 0.24;
    const i = Math.floor(this.t / each);
    return p[0] + (this.st === 'move' || this.st === 'idle' || this.st === 'rest' ? i % p[1] : Math.min(p[1] - 1, i));
  }
  damage(n: number, fromX: number, push: number, f: Field): boolean {
    if (this.st === 'die') return false;
    if (this.far !== null) { this.flash = 0.12; this.awake = true; this.owed += n; this.owedT = 0.2; this.hp = Math.max(1, this.hp - n); f.passed(this, n, fromX, push); return false; }
    this.hp -= n;
    this.flash = 0.12;
    this.awake = true;
    if (!this.keeper) {
      const d = this.x < fromX ? -1 : 1;
      this.body.vx = d * 90 * push * this.k.heft;
      if (push * this.k.heft > 0.4) this.body.vy = Math.min(this.body.vy, -70 * this.k.heft);
      // A blow in the wind-up breaks it off for the light ones.
      if (this.k.heft >= 0.7 && this.st !== 'act') this.go('hurt');
    }
    if (this.hp <= 0) this.fall1(f);
    return this.hp <= 0;
  }
  fall1(f: Field): void { this.go('die'); this.hung = false; f.sfx(this.keeper ? 'crumble' : 'soul'); f.burst(this.x, this.y, this.keeper ? 60 : 14, this.beast ? ['#c98a6a', '#f0d0a0'] : ['#b8b4be', '#6e6a78', this.k.glow || '#ffffff'], 90, 60); }
  step(dt: number, f: Field, map: TileMap): void {
    const b = this.body;
    const { k } = this;
    this.px = b.x;
    this.py = b.y;
    this.life += dt;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.cool = Math.max(0, this.cool - dt);
    this.slow = Math.max(0, this.slow - dt);
    if (this.st === 'die') { if (!this.flies || this.t > 0.3) { b.vy = Math.min(300, b.vy + 700 * dt); b.vx *= 0.9; moveBody(b, dt, map); } if (this.t > (this.keeper ? 1.6 : 0.6)) this.gone = true; return; }
    if (this.burn > 0) { const was = Math.floor(this.burn * 2); this.burn -= dt; if (Math.floor(this.burn * 2) !== was) { this.hp -= Math.max(1.5, this.max * (this.keeper ? 0.002 : 0.03)); this.flash = 0.05; f.burst(this.x, this.y, 3, ['#ff8a34', '#ffd070'], 30, 40); if (this.hp <= 0) this.damage(1, this.x, 0, f); } }
    if (this.stun > 0) { this.stun -= dt; if (!this.flies) this.fall(dt, map); return; }
    if (this.st === 'hurt') { this.fall(dt, map); if (this.t > 0.22) this.go('move'); return; }
    if (this.beast) { this.graze(dt, f, map); return; }
    const dx = f.me.x - this.x;
    const dy = f.me.y - this.y;
    const far = Math.hypot(dx, dy);
    if (!this.awake && f.me.seen && (this.keeper || (Math.abs(dx) < 190 && Math.abs(dy) < (this.flies ? 150 : 84)) || this.life > 30)) this.awake = true;
    if (this.awake && !f.me.seen && !this.keeper) this.awake = false;
    if (this.keeper) { this.keep(dt, f, map, dx, dy, far); return; }
    // The light where somebody remembers is not for them, except when the Tide carries them in.
    const deep = f.depth(this.x, this.foot - 6);
    if (deep > 0.5 && !f.tide && !this.wake) { this.hp -= dt * 14; this.fled = 1.5; if (this.hp <= 0) { this.damage(1, this.x, 0, f); return; } }
    this.fled = Math.max(0, this.fled - dt);
    switch (this.st) {
      case 'tell': this.tell(dt, f, map, dx); return;
      case 'act': this.act(dt, f, map); return;
      case 'rest': if (this.flies) this.hover(dt, map, 0, -10); else { b.vx *= 0.86; this.fall(dt, map); } if (this.t > k.rest) this.go('move'); return;
      default:
    }
    this.roam(dt, f, map, dx, dy, far);
  }
  private fall(dt: number, map: TileMap): void { const b = this.body; b.vy = Math.min(340, b.vy + 900 * dt); moveBody(b, dt, map); if (b.grounded && this.st === 'hurt') b.vx *= 0.8; }
  private hover(dt: number, map: TileMap | null, vx: number, vy: number): void { const b = this.body; b.vx += (vx - b.vx) * Math.min(1, dt * 4); b.vy += (vy - b.vy) * Math.min(1, dt * 4); if (map) { b.grounded = false; moveBody(b, dt, map); } else { b.x += b.vx * dt; b.y += b.vy * dt; } }
  /** Whether the ground goes on a step ahead, not deeper than a few tiles. */
  private footing(map: TileMap, dir: number): boolean { const c = Math.floor((this.x + dir * (this.body.w / 2 + 6)) / 16); const r = Math.floor((this.foot + 2) / 16); for (let i = 0; i < 6; i++) if (map.cell(Math.max(0, Math.min(map.cols - 1, c)), r + i) !== 0) return true; return false; }

  private roam(dt: number, f: Field, map: TileMap, dx: number, dy: number, far: number): void {
    const b = this.body;
    const { k } = this;
    const pace = k.speed * (this.slow > 0 ? 0.45 : 1);
    if (this.hung) {
      b.vx = b.vy = 0;
      if (this.st !== 'idle') this.go('idle');
      if (this.awake && Math.abs(dx) < 34 && dy > 0 && dy < 190) { this.hung = false; f.sfx('skitter'); b.vy = 40; this.go('move'); }
      return;
    }
    const chase = this.awake && this.fled <= 0;
    if (!chase) {
      // Nobody about: a few steps, a stop, a few steps.
      const q = Math.sin(this.life * 0.6 + this.id * 7);
      const dir = this.fled > 0 ? (Math.sign(-dx) || 1) : Math.sign(Math.sin(this.life * 0.23 + this.id * 3)) || 1;
      const on = q > 0.1 || this.fled > 0;
      if (on) this.dir = dir as 1 | -1;
      if (this.flies) this.hover(dt, k.way === 'drift' ? null : map, on ? dir * pace * 0.5 : 0, Math.sin(this.life * 1.7 + this.id) * 12);
      else { b.vx = on && this.footing(map, dir) ? dir * pace * (this.fled > 0 ? 1.6 : 0.5) : 0; this.climbStep(map); this.fall(dt, map); }
      const st = on ? 'move' : 'idle';
      if (this.st !== st) this.go(st);
      return;
    }
    if (this.st === 'idle') { this.go('move'); if (Math.random() < 0.4) f.sfx(this.flies ? 'chirr' : 'rattle'); }
    this.dir = (Math.sign(dx) || 1) as 1 | -1;
    // Snuffers go for lamps before people.
    if (k.id === 'snuffer') {
      const l = f.lamp(this.x, this.y);
      if (l && Math.hypot(l.x - this.x, l.y - this.y) < far + 60) {
        const lx = l.x - this.x;
        const ly = l.y - this.y;
        const d = Math.hypot(lx, ly) || 1;
        this.dir = (Math.sign(lx) || 1) as 1 | -1;
        this.hover(dt, null, (lx / d) * pace, (ly / d) * pace + Math.sin(this.life * 3) * 8);
        if (d < 12) { l.snuff(); f.sfx('hiss'); f.burst(l.x, l.y, 10, ['#dfe6f2', '#8a8794'], 30, 30); this.go('rest'); }
        return;
      }
    }
    const level = Math.abs(dy) < 30;
    switch (k.way) {
      case 'walk': case 'drop': case 'lurk': case 'burst': case 'charge': case 'hop': {
        const near = k.way === 'charge' ? 120 : k.way === 'burst' ? 26 : k.reach + 8;
        if (Math.abs(dx) < near && level && this.cool <= 0 && (b.grounded || k.way !== 'hop')) { this.go('tell'); f.sfx(k.way === 'burst' ? 'hiss' : k.way === 'charge' ? 'rattle' : 'skitter'); b.vx = 0; return; }
        if (k.way === 'hop') { if (b.grounded) { b.vx *= 0.7; if (this.t > 0.5) { b.vy = -210; b.vx = this.dir * pace * 1.6; b.grounded = false; this.go('move'); f.sfx('squelch'); } } }
        else { const dir = this.dir; b.vx = Math.abs(dx) < 6 ? 0 : dir * pace * (k.way === 'charge' ? 0.32 : 1); if (dy > -20 && b.grounded && !this.footing(map, dir)) b.vx = 0; this.climbStep(map); }
        this.fall(dt, map);
        return;
      }
      case 'shoot': {
        const want = 96;
        const gap = Math.abs(dx);
        const away = gap < want - 24 ? -1 : gap > want + 40 ? 1 : 0;
        if (this.flies) this.hover(dt, map, this.dir * away * pace, Math.max(-pace, Math.min(pace, (dy - 24) * 1.4)) + Math.sin(this.life * 2) * 8);
        else { b.vx = this.dir * away * pace; if (!this.footing(map, this.dir * away)) b.vx = 0; this.climbStep(map); this.fall(dt, map); }
        if (far < k.reach + 40 && this.cool <= 0 && this.clear(f, map)) { this.go('tell'); f.sfx('charge'); }
        return;
      }
      case 'fly': case 'drift': {
        const up = k.way === 'fly' ? 34 : 0;
        const tx = dx - (k.way === 'fly' ? this.dir * 30 : 0);
        const d = Math.hypot(tx, dy - up) || 1;
        this.hover(dt, k.way === 'drift' ? null : map, (tx / d) * pace, ((dy - up) / d) * pace + Math.sin(this.life * 4 + this.id) * 16);
        if (Math.abs(dx) < k.reach + 34 && Math.abs(dy) < 60 && this.cool <= 0) { this.go('tell'); f.sfx(k.way === 'fly' ? 'chirr' : 'gust'); }
        return;
      }
      default:
    }
  }
  /** Walks up what it can and jumps what it cannot. */
  private climbStep(map: TileMap): void {
    const b = this.body;
    if (!b.grounded || !b.vx) return;
    const c = Math.floor((this.x + Math.sign(b.vx) * (b.w / 2 + 3)) / 16);
    const r = Math.floor((this.foot - 2) / 16);
    if (c < 0 || c >= map.cols) return;
    if (map.cell(c, r) === 1 && map.cell(c, r - 1) === 1 && this.awake) { b.vy = -300; b.grounded = false; }
  }
  private clear(f: Field, map: TileMap): boolean {
    const n = 14;
    for (let i = 1; i < n; i++) { const x = this.x + ((f.me.x - this.x) * i) / n; const y = this.y - 4 + ((f.me.y - this.y) * i) / n; if (map.cell(Math.max(0, Math.min(map.cols - 1, Math.floor(x / 16))), Math.floor(y / 16)) === 1) return false; }
    return true;
  }
  private tell(dt: number, f: Field, map: TileMap, dx: number): void {
    const b = this.body;
    if (this.flies) this.hover(dt, this.k.way === 'drift' ? null : map, -this.dir * 14, -8); else { b.vx = 0; this.fall(dt, map); }
    // It may still turn in the first half, and has chosen in the second.
    if (this.t < this.k.tell * 0.5) this.dir = (Math.sign(dx) || 1) as 1 | -1;
    if (this.t < this.k.tell) return;
    this.struck = false;
    this.ax = f.me.x;
    this.ay = f.me.y;
    this.go('act');
    const { k } = this;
    if (k.way === 'shoot') {
      const v = k.shot === 'glare' ? 190 : 150;
      const n = k.shot === 'spark' ? 3 : 1;
      for (let i = 0; i < n; i++) { const a = Math.atan2(this.ay - this.y + 4, this.ax - this.x) + (i - (n - 1) / 2) * 0.22; f.shots.push({ x: this.x + this.dir * 8, y: this.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 0, turn: 0, hurt: k.hurt, kind: k.shot ?? 'shard', life: 2.4, mine: false, r: 4, pierce: 0, hit: new Set(), color: k.glow, ...(k.eats ? { eats: k.eats } : {}) }); }
      f.sfx('bolt');
    } else if (k.way === 'burst') {
      f.zones.push({ x: this.x - k.reach, y: this.y - k.reach, w: k.reach * 2, h: k.reach * 2, warn: 0, live: 0.18, t: 0, hurt: k.hurt, kind: 'blast', vx: 0, hit: false, mine: false, color: k.glow });
      f.burst(this.x, this.y, 30, ['#ffd070', '#ff8a34', '#5a3428'], 150, 60);
      f.shake(0.4);
      f.sfx('thud');
      this.gone = true;
    } else f.sfx(k.way === 'charge' ? 'charge' : 'swing');
  }
  private act(dt: number, f: Field, map: TileMap): void {
    const b = this.body;
    const { k } = this;
    const hit = (x: number, y: number, w: number, h: number, push = 1) => { if (!this.struck && f.touching(x, y, w, h) && f.hurt(k.hurt * f.power.hurt, this.x, push, k.eats)) this.struck = true; };
    switch (k.way) {
      case 'walk': case 'drop': case 'lurk': {
        b.vx = this.t < 0.16 ? this.dir * Math.max(70, k.speed * 2.4) : b.vx * 0.8;
        this.fall(dt, map);
        if (this.t < 0.2) hit(this.dir > 0 ? this.x : this.x - k.reach, b.y - 2, k.reach, b.h + 2);
        if (this.t > 0.3) this.rest(k.rest);
        return;
      }
      case 'hop': {
        if (this.t < dt * 1.5) { b.vy = -190; b.vx = this.dir * 130; b.grounded = false; }
        this.fall(dt, map);
        hit(b.x, b.y, b.w, b.h, 0.7);
        if (b.grounded && this.t > 0.15) this.rest(k.rest);
        return;
      }
      case 'charge': {
        b.vx = this.dir * k.speed;
        const was = b.x;
        this.fall(dt, map);
        hit(b.x - 2, b.y, b.w + 4, b.h, 1.6);
        if (Math.floor(this.t * 12) !== Math.floor((this.t - dt) * 12)) f.burst(this.x - this.dir * 10, this.foot, 2, ['#8a7a6a'], 24, 20);
        const blocked = Math.abs(b.x - was) < 0.2 && this.t > 0.05;
        if (blocked) { this.stun = 1.1; f.shake(0.25); f.sfx('thud'); f.burst(this.x + this.dir * b.w * 0.5, this.y, 8, ['#c8c0b4', '#8a8088'], 60, 30); this.rest(k.rest); } else if (this.t > 1.15 || (this.t > 0.3 && !this.footing(map, this.dir))) this.rest(k.rest);
        return;
      }
      case 'fly': case 'drift': {
        const d = Math.hypot(this.ax - this.x, this.ay - this.y) || 1;
        if (this.t < 0.42) { b.vx = ((this.ax - this.x) / d) * 190; b.vy = ((this.ay - this.y) / d) * 190; }
        if (k.way === 'drift') { b.x += b.vx * dt; b.y += b.vy * dt; } else { b.grounded = false; moveBody(b, dt, map); }
        hit(b.x - 1, b.y - 1, b.w + 2, b.h + 2, 0.7);
        if (this.t > 0.5 || d < 6) this.rest(k.rest);
        return;
      }
      case 'shoot': if (this.flies) this.hover(dt, map, -this.dir * 20, 0); else { b.vx = -this.dir * 16; this.fall(dt, map); } if (this.t > 0.28) this.rest(k.rest); return;
      default: this.rest(k.rest);
    }
  }
  private rest(cool: number): void { this.go('rest'); this.cool = cool + 0.35 + Math.random() * 0.5; }
  /** Animals: they eat, and they run from noise and from you. */
  private graze(dt: number, f: Field, map: TileMap): void {
    const b = this.body;
    const { k } = this;
    const dx = this.x - f.me.x;
    const near = Math.abs(dx) < (k.id === 'toad' ? 34 : 86) && Math.abs(this.y - f.me.y) < 60;
    const angry = k.way === 'graze' && this.hp < this.max;
    if (angry && Math.abs(dx) < 20 && this.cool <= 0) { if (f.touching(b.x - 3, b.y, b.w + 6, b.h)) f.hurt(k.hurt * f.power.hurt, this.x, 0.6); this.cool = 1.2; f.sfx('caw'); this.go('act'); }
    if ((near && k.way === 'shy') || this.fled > 0) { if (this.fled <= 0) this.fled = 1.6; this.fled -= dt; this.dir = (Math.sign(dx) || 1) as 1 | -1; if (this.st !== 'move') this.go('move'); }
    const run = this.fled > 0;
    const on = run || angry || Math.sin(this.life * 0.5 + this.id * 5) > 0.55;
    if (!run && on && !angry) this.dir = (Math.sign(Math.sin(this.life * 0.17 + this.id * 9)) || 1) as 1 | -1;
    if (angry) this.dir = (Math.sign(-dx) || 1) as 1 | -1;
    if (k.id === 'dawnbird') { if (run) { b.vx = this.dir * k.speed; b.vy = -70; b.x += b.vx * dt; b.y += b.vy * dt; if (this.fled < 0.1) this.gone = true; } else this.fall(dt, map); return; }
    const hops = k.id === 'hare' || k.id === 'toad';
    b.vx = on && (run || this.footing(map, this.dir)) ? this.dir * (run ? k.speed : k.speed * 0.2) : 0;
    if (hops && b.vx && b.grounded) { b.vy = run ? -150 : -90; b.grounded = false; }
    if (b.grounded && b.vx) { const c = Math.floor((this.x + this.dir * (b.w / 2 + 4)) / 16); if (c > 0 && c < map.cols && map.cell(c, Math.floor((this.foot - 2) / 16)) === 1) { b.vy = -270; b.grounded = false; } }
    this.fall(dt, map);
    const st = on ? 'move' : 'idle';
    if (this.st !== st && this.st !== 'act') this.go(st);
    if (this.st === 'act' && this.t > 0.3) this.go('idle');
  }

  // ── The keepers ────────────────────────────────────────────────────────────
  private keep(dt: number, f: Field, map: TileMap, dx: number, dy: number, far: number): void {
    const b = this.body;
    const { k } = this;
    const h = this.home;
    const angry = this.hp < this.max * 0.5;
    const pace = k.speed * (angry ? 1.35 : 1);
    if (this.art) { this.arts(dt, f, map, dx, angry); return; }
    if (this.st === 'rest') { if (this.flies) this.hover(dt, map, 0, 6); else { b.vx *= 0.85; this.fall(dt, map); } if (this.t > k.rest * (angry ? 0.7 : 1)) this.go('move'); return; }
    if (this.st !== 'move') this.go('move');
    this.dir = (Math.sign(dx) || 1) as 1 | -1;
    const want = k.reach * 0.8;
    if (this.flies) this.hover(dt, map, Math.abs(dx) > want + 20 ? this.dir * pace : Math.abs(dx) < want - 10 ? -this.dir * pace * 0.6 : 0, Math.max(-pace, Math.min(pace, dy - 46)) + Math.sin(this.life * 2) * 10);
    else { b.vx = Math.abs(dx) > want ? this.dir * pace : 0; this.climbStep(map); this.fall(dt, map); }
    if (h) { const cx = h.x + h.w / 2; if (Math.abs(this.x - cx) > h.w / 2 - b.w) b.x += Math.sign(cx - this.x) * 40 * dt; }
    if (this.t > (angry ? 0.7 : 1.1)) {
      const acts = KEEPERS.find((q) => q.id === k.id)!.acts.filter((a) => a !== this.last && (a !== 'brood' || this.n < 3) && !((a === 'swing' || a === 'sweep' || a === 'shovel') && far > 130));
      this.art = acts[Math.floor(Math.random() * acts.length)]!;
      this.last = this.art;
      this.go('tell');
      this.struck = false;
      this.ax = f.me.x;
      this.ay = f.me.y;
      f.sfx(this.art === 'toll' ? 'toll' : this.art === 'glare' ? 'charge' : this.art === 'step' ? 'chime' : this.art === 'wave' ? 'undertow' : 'roar');
    }
  }
  private zone(f: Field, x: number, w: number, h: number, warn: number, live: number, kind: string, hurt = this.k.hurt, vx = 0): void {
    // Marks lie on the floor under them, wherever the floor is.
    let r = Math.floor((this.foot - 8) / 16);
    const c = Math.max(1, Math.min(f.w.cols - 2, Math.floor(x / 16)));
    for (let i = 0; i < 14 && !f.w.solid(c, r + 1); i++) r++;
    const y = (r + 1) * 16;
    f.zones.push({ x: x - w / 2, y: y - h, w, h, warn, live, t: 0, hurt: hurt * f.power.hurt, kind, vx, hit: false, mine: false, color: this.k.glow });
  }
  private fan(f: Field, n: number, spread: number, v: number, kind: string, turn = 0, g = 0): void { const a0 = Math.atan2(f.me.y - this.y, f.me.x - this.x); for (let i = 0; i < n; i++) { const a = a0 + (n === 1 ? 0 : (i / (n - 1) - 0.5) * spread); f.shots.push({ x: this.x + Math.cos(a) * 12, y: this.y - 6 + Math.sin(a) * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, turn, hurt: this.k.hurt * 0.7 * f.power.hurt, kind, life: 4, mine: false, r: 4, pierce: 0, hit: new Set(), color: this.k.glow }); } }
  private arts(dt: number, f: Field, map: TileMap, dx: number, angry: boolean): void {
    const b = this.body;
    const { k, art } = this;
    const tell = k.tell * (angry ? 0.82 : 1);
    if (this.st === 'tell') {
      if (this.flies) this.hover(dt, map, 0, -14); else { b.vx = 0; this.fall(dt, map); }
      if (this.t < tell * 0.6) this.dir = (Math.sign(dx) || 1) as 1 | -1;
      if (this.t - dt < 0.02) {
        if (art === 'roots') for (let i = 0; i < (angry ? 5 : 3); i++) this.zone(f, f.me.x + (i - (angry ? 2 : 1)) * 46, 22, 40, tell + i * 0.14, 0.4, 'root');
        if (art === 'coals') for (let i = 0; i < (angry ? 8 : 5); i++) this.zone(f, f.me.x + (Math.random() - 0.5) * 190, 20, 150, tell + i * 0.16, 0.22, 'coal');
        if (art === 'erase') for (let i = 0; i < 4; i++) this.zone(f, f.me.x + (i - 1.5) * 62 + (Math.random() - 0.5) * 20, 30, 170, tell + 0.1, 0.45, 'blank');
        if (art === 'glare') { this.ax = f.me.x; this.ay = f.me.y; }
      }
      if (art === 'glare' && this.t < tell * 0.7) { this.ax = f.me.x; this.ay = f.me.y; }
      if (this.t < tell) return;
      this.go('act');
      const both = (v: number, kind: string, h: number) => { this.zone(f, this.x + 20, 18, h, 0, 1.5, kind, k.hurt * 0.8, v); this.zone(f, this.x - 20, 18, h, 0, 1.5, kind, k.hurt * 0.8, -v); };
      switch (art) {
        case 'brood': for (let i = 0; i < 2; i++) { f.spawn('smudge', this.x + (i ? 34 : -34), this.foot - 20); this.n++; } f.sfx('squelch'); break;
        case 'toll': both(150, 'ring', 22); f.shake(0.5); f.sfx('bell'); break;
        case 'stamp': both(170, 'ring', 24); f.shake(0.7); f.sfx('slam'); break;
        case 'wave': this.zone(f, this.x + this.dir * 24, 30, 38, 0, 2, 'wave', k.hurt, this.dir * 130); f.sfx('undertow'); break;
        case 'motes': this.fan(f, angry ? 9 : 6, 2.6, 70, 'mote', 1.5); f.sfx('kindle'); break;
        case 'masks': this.fan(f, angry ? 7 : 5, 3.4, 90, 'mask', 1.9); f.sfx('gust'); break;
        case 'keys': this.fan(f, angry ? 7 : 5, 1.1, 210, 'key'); f.sfx('metal'); break;
        case 'shovel': for (let i = 0; i < (angry ? 6 : 4); i++) f.shots.push({ x: this.x + this.dir * 16, y: this.y - 14, vx: this.dir * (70 + i * 42), vy: -190 - Math.random() * 60, g: 520, turn: 0, hurt: k.hurt * 0.7 * f.power.hurt, kind: 'coal', life: 3, mine: false, r: 5, pierce: 0, hit: new Set(), color: k.glow }); f.sfx('swing'); break;
        case 'step': { const side = Math.sign(f.me.x - this.x) || 1; f.burst(this.x, this.y, 24, [k.glow, '#ffffff'], 80, 20); b.x = f.me.x + side * 34 - b.w / 2; if (this.home) b.x = Math.max(this.home.x + 8, Math.min(this.home.x + this.home.w - b.w - 8, b.x)); this.dir = -side as 1 | -1; f.burst(this.x, this.y, 24, [k.glow, '#ffffff'], 80, 20); f.sfx('portal'); break; }
        case 'hush': f.zones.push({ x: this.x - 300, y: this.y - 200, w: 600, h: 400, warn: 99, live: 0, t: 0, hurt: 0, kind: 'hush', vx: 0, hit: true, mine: false, color: '#000000' }); f.sfx('deepBell'); break;
        case 'lunge': case 'dive': case 'swing': case 'sweep': f.sfx('swing'); break;
        case 'glare': f.sfx('flare'); f.shake(0.3); break;
        default:
      }
      return;
    }
    // Under way.
    const melee = (reach: number, w: number) => { if (!this.struck && f.touching(this.dir > 0 ? this.x - 8 : this.x - reach + 8, b.y - 6, reach, b.h + 6) && f.hurt(k.hurt * f.power.hurt, this.x, w)) this.struck = true; };
    let done = 0.5;
    switch (art) {
      case 'lunge': b.vx = this.t < 0.45 ? this.dir * 230 : b.vx * 0.85; this.fall(dt, map); if (this.t < 0.5) melee(k.reach * 0.7, 1.4); done = 0.6; break;
      case 'dive': { if (this.t < 0.02) { this.ax = f.me.x; this.ay = f.me.y; } const d = Math.hypot(this.ax - this.x, this.ay - this.y) || 1; if (this.t < 0.6 && d > 8) { b.vx = ((this.ax - this.x) / d) * 260; b.vy = ((this.ay - this.y) / d) * 260; } else { b.vx *= 0.9; b.vy *= 0.9; } b.grounded = false; moveBody(b, dt, map); if (this.t < 0.65) melee(k.w, 1.4); done = 0.8; break; }
      case 'swing': case 'sweep': b.vx = this.t < 0.2 ? this.dir * 120 : b.vx * 0.8; this.fall(dt, map); if (this.t > 0.04 && this.t < 0.24) melee(k.reach, 1.6); done = 0.42; break;
      case 'step': b.vx = 0; this.fall(dt, map); if (this.t > 0.34 && this.t < 0.5) melee(k.reach * 0.8, 1.2); done = 0.66; break;
      case 'glare': {
        // A line of light from the eye, that stays where it was aimed.
        if (this.flies) this.hover(dt, map, 0, 0);
        if (this.t < 0.45 && !this.struck) { const a = Math.atan2(this.ay - this.y, this.ax - this.x); for (let i = 1; i < 26; i++) { const x = this.x + Math.cos(a) * i * 10; const y = this.y + Math.sin(a) * i * 10; if (f.touching(x - 4, y - 4, 8, 8)) { if (f.hurt(k.hurt * f.power.hurt, this.x, 1)) this.struck = true; break; } if (f.w.solid(Math.floor(x / 16), Math.floor(y / 16)) && i > 3) break; } }
        done = 0.6;
        break;
      }
      default: if (this.flies) this.hover(dt, map, 0, 0); else { b.vx *= 0.8; this.fall(dt, map); }
    }
    if (this.t > done) {
      // Once it is hurt enough, some arts come twice.
      if (angry && (art === 'swing' || art === 'lunge' || art === 'sweep') && Math.random() < 0.45) { this.go('tell'); this.t = tell * 0.55; this.struck = false; this.dir = (Math.sign(dx) || 1) as 1 | -1; return; }
      this.art = '';
      this.go('rest');
    }
  }
  /** Where the beam goes, for whoever draws it. */
  get aim(): { a: number; on: boolean } | null { return this.art === 'glare' && (this.st === 'tell' || this.t < 0.45) ? { a: Math.atan2(this.ay - this.y, this.ax - this.x), on: this.st === 'act' } : null; }
}
