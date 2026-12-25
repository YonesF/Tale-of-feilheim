/**
 * The wanderer in the Hearthwild (T-176). They walk, leap and dash exactly as in the story (the same numbers, the same
 * physics); what is theirs here is climbing, swimming, falling too far, and swinging whatever is in their hand.
 */
import { DASH, FLOW, PHYS, PLAYER_MOVEMENT } from '../data/player.ts';
import { Cell, moveBody, type Body, type TileMap } from '../engine/physics.ts';
import { PLAYER } from './data/balance.ts';
import { ROPE } from './data/ribbons.ts';
import { tileOf } from './data/tiles.ts';
import type { Sfx } from '../../scripts/sound.ts';
import type { World } from './world.ts';

export interface Keys { readonly left: boolean; readonly right: boolean; readonly up: boolean; readonly down: boolean; readonly jump: boolean; readonly jumped: boolean; readonly dashed: boolean }
/** So many are a full breath. */
export const BUBBLES = 5;
export interface Legs { readonly speed: number; readonly leap: number; readonly fall: number; readonly breath: number; readonly dash: number }
export interface Swing { t: number; readonly time: number; readonly how: 'arms' | 'thrust' | 'tool' | 'aim'; readonly dir: 1 | -1; readonly item: string; readonly angle: number; struck: boolean; readonly hit: Set<number> }
/** As much of somebody as it takes to draw them: the wanderer here, or a friend in another game (T-180). */
export interface Figure {
  readonly facing: 1 | -1; readonly climb: number | null; readonly sitting: boolean; readonly cx: number; readonly cy: number; readonly foot: number;
  readonly anim: { readonly name: string; readonly frame: number };
  readonly swing: { readonly t: number; readonly time: number; readonly how: Swing['how']; readonly item: string; readonly angle: number } | null;
}
export interface BodyHost { sfx(name: Sfx): void; dust(x: number, y: number, n: number): void; splash(x: number, y: number): void; hurt(hearts: number, why: string): void }

export class Wanderer {
  readonly body: Body = { x: 0, y: 0, w: 10, h: 22, vx: 0, vy: 0, grounded: false };
  facing: 1 | -1 = 1;
  swing: Swing | null = null;
  /** Which way the ladder is being climbed, or null off it. */
  climb: number | null = null;
  /** Share of the body under water, and seconds of breath left. */
  wet = 0;
  air: number = PLAYER.breath;
  dash: { t: number; dir: number } | null = null;
  dashCd = 0;
  /** Seconds in which nothing can touch them. */
  safe = 0;
  /** Seconds they are knocked about. */
  stun = 0;
  sitting = false;
  anim = { name: 'idle', frame: 0, t: 0 };
  readonly ghosts: { key: string; x: number; y: number; flip: boolean; life: number }[] = [];
  /** A thrown line, pulling. */
  line: { x: number; y: number; t: number } | null = null;
  /** Boards under their feet that are no part of the ground, and a rope they hang from. */
  deck: { y: number; v: number; x0: number; x1: number; was: number } | null = null;
  glide: { k: number; dir: 1 | -1; v: number; len: number; at: (k: number) => { x: number; y: number } } | null = null;
  px = 0;
  py = 0;
  private coyote = 0;
  private buffer = 0;
  private through = 0;
  private topY = 0;
  private airDash = true;
  private drownT = 0;
  private readonly host: BodyHost;
  private readonly world: World;
  private readonly map: TileMap;
  constructor(world: World, host: BodyHost) {
    this.world = world;
    this.host = host;
    const me = this;
    this.map = { cols: world.cols, rows: world.rows, size: 16, cell(c, r) { const q = world.forPlayer.cell(c, r); return q === Cell.OneWay && me.through > 0 ? Cell.Air : q; } };
  }
  get cx(): number { return this.body.x + 5; }
  get cy(): number { return this.body.y + 11; }
  get foot(): number { return this.body.y + this.body.h; }
  place(x: number, y: number): void { const b = this.body; b.x = this.px = x; b.y = this.py = y; b.vx = b.vy = 0; b.grounded = false; this.topY = y; this.climb = null; this.dash = null; this.swing = null; this.line = this.glide = this.deck = null; this.ghosts.length = 0; }
  /**
   * The side of a wall one can push off from in the air, or 0. Whoever digs a hole gets out of it again by jumping, and
   * finds that out without being told. The walls of a vault are too smooth for it.
   */
  private wallAt(move: number): number {
    const b = this.body;
    for (const d of [move || this.facing, -(move || this.facing)]) {
      const c = Math.floor((d > 0 ? b.x + b.w + 3 : b.x - 3) / 16);
      for (const y of [b.y + b.h - 4, b.y + b.h / 2]) { const r = Math.floor(y / 16); if (this.world.solid(c, r) && tileOf(this.world.get(c, r)).need < 99 && !this.world.any(c, r)) return d; }
    }
    return 0;
  }
  private kickT = 0;
  /** How long somebody has been pressing down on a walkway. */
  private downT = 0;
  shove(vx: number, vy: number, stun: number): void { this.body.vx = vx; this.body.vy = vy; this.body.grounded = false; this.stun = stun; this.climb = null; this.dash = null; this.topY = this.body.y; }
  private ladderAt(): boolean { const c = Math.floor(this.cx / 16); return this.world.ladder(c, Math.floor((this.foot - 3) / 16)) || this.world.ladder(c, Math.floor((this.body.y + 6) / 16)); }

  step(dt: number, k: Keys, q: Legs, still: boolean): void {
    const b = this.body;
    this.px = b.x;
    this.py = b.y;
    this.safe = Math.max(0, this.safe - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.through = Math.max(0, this.through - dt);
    this.kickT = Math.max(0, this.kickT - dt);
    this.buffer = k.jumped ? PHYS.buffer : Math.max(0, this.buffer - dt);
    this.coyote = b.grounded ? PHYS.coyote : Math.max(0, this.coyote - dt);
    for (const g of this.ghosts) g.life -= dt;
    while (this.ghosts[0] && this.ghosts[0].life <= 0) this.ghosts.shift();
    const move = this.stun > 0 || still ? 0 : (k.right ? 1 : 0) - (k.left ? 1 : 0);
    if (move && !this.swing) this.facing = move as 1 | -1;
    if (move || k.jumped) this.sitting = false;
    this.water(dt, q);
    if (this.line) { this.pull(dt); this.animate(dt); return; }
    if (this.glide) { this.hang(dt, k); this.animate(dt); return; }
    // On a ladder one hangs until one lets go.
    const hold = this.ladderAt();
    if (this.climb !== null && !hold) { this.climb = null; if (k.up) b.vy = -120; }
    if (this.climb === null && hold && !still && this.stun <= 0 && !this.dash && ((k.up && b.vy > -160) || (k.down && !b.grounded) || (k.down && this.world.ladder(Math.floor(this.cx / 16), Math.floor((this.foot + 3) / 16))))) { this.climb = 0; this.host.sfx('step'); }
    if (this.climb !== null) {
      const v = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      this.climb = v;
      b.vy = v * PLAYER.climb * q.speed;
      b.vx = move * PHYS.run * 0.55;
      const mid = Math.floor(this.cx / 16) * 16 + 8;
      if (!move) b.x += (mid - this.cx) * Math.min(1, dt * 10);
      this.topY = b.y;
      if (this.buffer > 0) { this.climb = null; this.buffer = 0; b.vy = k.down ? 40 : -PHYS.jump * 0.8; this.host.sfx('jump'); }
      const was = this.through;
      if (v > 0) this.through = 0.05;
      moveBody(b, dt, this.map);
      this.through = was;
      if (v > 0 && b.grounded) this.climb = null;
      this.animate(dt);
      return;
    }
    // Down goes down: through a walkway too, without another key.
    this.downT = k.down && b.grounded && !still && this.stun <= 0 && !this.swing && this.onPlank() ? this.downT + dt : 0;
    if (this.downT > 0.14) { this.downT = 0; this.through = 0.2; b.y += 2; b.grounded = false; }
    if (k.dashed && !still && this.stun <= 0 && this.dashCd <= 0 && (b.grounded || this.airDash) && this.wet < 0.6) {
      this.dash = { t: 0, dir: move || this.facing };
      this.facing = this.dash.dir as 1 | -1;
      this.dashCd = DASH.cooldown * q.dash;
      this.airDash = b.grounded;
      this.swing = null;
      this.safe = Math.max(this.safe, DASH.duration + 0.05);
      this.host.sfx('dash');
      this.host.dust(this.cx, this.foot, 6);
    }
    const swim = this.wet > 0.45;
    if (this.dash) {
      this.dash.t += dt;
      b.vx = this.dash.dir * DASH.speed;
      b.vy = 0;
      if (this.ghosts.length < 6 && Math.floor(this.dash.t / 0.035) !== Math.floor((this.dash.t - dt) / 0.035)) this.ghosts.push({ key: `hero.${this.anim.name}.${this.anim.frame}`, x: this.cx, y: this.foot, flip: this.facing < 0, life: 0.22 });
      if (this.dash.t >= DASH.duration) { this.dash = null; b.vx = Math.sign(b.vx) * PHYS.run * q.speed; }
      this.topY = b.y;
    } else {
      const top = PHYS.run * q.speed * (swim ? PLAYER.swim : 1) * (this.swing && b.grounded ? 0.62 : 1);
      if (move) {
        const against = b.vx * move < 0;
        const acc = (against ? (b.grounded ? FLOW.turnBrake : FLOW.airTurnBrake) : PHYS.accel) * (b.grounded || against ? 1 : PHYS.airControl);
        const want = move * top;
        b.vx = b.vx < want ? Math.min(want, b.vx + acc * dt) : Math.max(want, b.vx - acc * dt);
      } else {
        const d = PHYS.decel * (this.stun > 0 ? PLAYER_MOVEMENT.stunDecelFactor : b.grounded ? 1 : PLAYER_MOVEMENT.airDecelFactor) * dt;
        b.vx = Math.abs(b.vx) <= d ? 0 : b.vx - Math.sign(b.vx) * d;
      }
      if (this.buffer > 0 && !still && this.stun <= 0) {
        if (k.down && b.grounded && this.onPlank()) { this.through = 0.2; this.buffer = 0; b.y += 2; b.grounded = false; }
        else if (this.coyote > 0) { b.vy = -PHYS.jump * q.leap; b.grounded = false; this.coyote = this.buffer = 0; this.host.sfx('jump'); this.host.dust(this.cx, this.foot, 3); }
        else if (!swim && !b.grounded && this.kickT <= 0 && this.wallAt(move)) { const side = this.wallAt(move); b.vy = -PHYS.jump * PLAYER.kick * q.leap; b.vx = -side * 70; this.kickT = 0.16; this.buffer = 0; this.topY = b.y; this.host.sfx('jump'); this.host.dust(this.cx + side * 7, this.foot - 6, 4); }
        else if (swim) { b.vy = -PHYS.jump * (this.wet > 0.85 ? 0.42 : 0.86); this.buffer = 0; this.host.sfx('step'); }
      }
      if (swim) {
        b.vy += PHYS.gravity * 0.2 * dt;
        if (k.jump || k.up) b.vy -= PHYS.gravity * 0.42 * dt;
        if (k.down) b.vy += PHYS.gravity * 0.2 * dt;
        b.vy = Math.max(-96, Math.min(k.down ? 110 : 54, b.vy));
        this.topY = b.y;
      } else {
        if (!k.jump && b.vy < -PHYS.jumpCut && this.stun <= 0) b.vy = -PHYS.jumpCut;
        const g = b.vy > 0 ? PLAYER_MOVEMENT.fallGravityMultiplier : Math.abs(b.vy) < PLAYER_MOVEMENT.apexVyThreshold && k.jump ? PLAYER_MOVEMENT.apexGravityMultiplier : 1;
        b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * g * dt);
      }
    }
    const fell = b.vy;
    const landed = moveBody(b, dt, this.map, FLOW.cornerAssist);
    if (b.vy < 0 || b.y < this.topY) this.topY = Math.min(this.topY, b.y);
    const d = this.deck;
    if (d && fell >= 0 && !k.jumped && b.x + b.w > d.x0 && b.x < d.x1 && this.foot >= d.y - 3 && this.foot <= Math.max(d.y, d.was) + 9) { b.y = d.y - b.h; b.vy = 0; b.grounded = true; this.topY = b.y; }
    if (landed) {
      const tiles = (b.y - this.topY) / 16;
      if (fell > 120) { this.host.sfx('land'); this.host.dust(this.cx, this.foot, fell > 260 ? 8 : 4); }
      const over = tiles - PLAYER.fall * q.fall;
      if (over > 0 && this.wet < 0.2) this.host.hurt(Math.ceil((over / PLAYER.fallPer + 0.01) * 2) / 2, 'fall');
    }
    if (b.grounded) { this.topY = b.y; this.airDash = true; }
    this.animate(dt);
  }
  private onPlank(): boolean { const r = Math.floor((this.foot + 1) / 16); let plank = false; for (const x of [this.body.x + 0.5, this.body.x + 9.5]) { const q = this.world.forPlayer.cell(Math.floor(x / 16), r); if (q === Cell.Solid) return false; if (q === Cell.OneWay) plank = true; } return plank; }
  private water(dt: number, q: Legs): void {
    const b = this.body;
    const c = Math.floor(this.cx / 16);
    let under = 0;
    for (let i = 0; i < 6; i++) { const y = b.y + 1 + i * 4; const r = Math.floor(y / 16); const n = this.world.wet(c, r); if (n && (y - r * 16 >= 16 - n * 2 || this.world.wet(c, r - 1) > 0)) under++; }
    const was = this.wet;
    this.wet = under / 6;
    if (was < 0.2 && this.wet >= 0.2 && b.vy > 60) { this.host.splash(this.cx, this.foot); b.vy *= 0.35; }
    if (this.wet > 0.85) {
      this.air -= dt / q.breath;
      if (this.air <= 0 && (this.drownT -= dt) <= 0) { this.drownT = PLAYER.drown; this.host.hurt(1, 'drown'); }
    } else { this.air = Math.min(PLAYER.breath, this.air + dt * 6); this.drownT = 0; }
  }
  /** Breath left, in bubbles over the head; null as long as there is nothing to worry about. */
  get bubbles(): number | null { return this.air > PLAYER.breath - 0.4 ? null : Math.max(0, Math.ceil((this.air / PLAYER.breath) * BUBBLES)); }
  /** Along the rope, until its end or until one lets go. */
  private hang(dt: number, k: Keys): void {
    const q = this.glide!;
    const b = this.body;
    const p0 = q.at(q.k);
    const p1 = q.at(Math.max(0, Math.min(1, q.k + q.dir * 0.01)));
    // Downhill it runs by itself; uphill one has to pull.
    q.v = Math.max(70, Math.min(ROPE.speed, q.v + (ROPE.gain * 0.5 + ((p1.y - p0.y) / Math.max(1, Math.abs(p1.x - p0.x))) * 420) * dt));
    q.k += (q.dir * q.v * dt) / q.len;
    const done = q.k <= 0 || q.k >= 1;
    const at = q.at(Math.max(0, Math.min(1, q.k)));
    b.x = at.x - 5;
    b.y = at.y + 5;
    this.topY = b.y;
    b.grounded = false;
    if (k.jumped || k.down || done) { this.glide = null; b.vx = q.dir * Math.min(150, q.v * 0.6); b.vy = k.down ? 20 : done ? -90 : -PHYS.jump * 0.8; if (!done) this.host.sfx('jump'); this.airDash = true; }
  }
  private pull(dt: number): void {
    const l = this.line!;
    const b = this.body;
    l.t += dt;
    const dx = l.x - this.cx;
    const dy = l.y - this.cy;
    const d = Math.hypot(dx, dy);
    if (d < 16 || l.t > 1.4) { this.line = null; b.vy = Math.min(b.vy, -150); b.vx *= 0.6; this.topY = b.y; return; }
    b.vx = (dx / d) * 300;
    b.vy = (dy / d) * 300;
    const ox = b.x;
    const oy = b.y;
    moveBody(b, dt, this.map);
    this.topY = b.y;
    if (l.t > 0.12 && Math.hypot(b.x - ox, b.y - oy) < 0.8) { this.line = null; b.vy = -170; }
  }
  private animate(dt: number): void {
    const b = this.body;
    if (this.swing) { this.swing.t += dt; if (this.swing.t >= this.swing.time) this.swing = null; }
    const name = this.stun > 0 ? 'hurt' : this.dash ? 'dash' : this.swing && this.swing.how !== 'tool' && this.climb === null ? 'attack' : this.sitting && b.grounded ? 'sit' : this.climb !== null ? 'walk' : !b.grounded ? (b.vy < 0 ? 'jump' : 'fall') : Math.abs(b.vx) > 8 ? 'walk' : 'idle';
    const a = this.anim;
    if (a.name !== name) { a.name = name; a.frame = 0; a.t = 0; }
    a.t += name === 'walk' ? (dt * (this.climb !== null ? Math.abs(b.vy) + Math.abs(b.vx) : Math.abs(b.vx))) / PHYS.run : dt;
    if (name === 'attack') { const p = this.swing!.t / this.swing!.time; a.frame = p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3; return; }
    if (name === 'hurt') { a.frame = 0; return; }
    if (name === 'dash') { a.frame = Math.floor(this.dash!.t * 20) % 2; return; }
    const rate = name === 'walk' ? 0.0675 : name === 'sit' ? 0.8 : name === 'idle' ? 0.28 : 0.11;
    const count = name === 'walk' ? 8 : name === 'idle' ? 6 : 2;
    if (a.t > rate) { a.t -= rate; a.frame = (a.frame + 1) % count; if (name === 'walk' && (a.frame === 1 || a.frame === 5) && (b.grounded || this.climb !== null)) this.host.sfx('step'); }
  }
}
