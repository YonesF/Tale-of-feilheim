import { Foe } from './foes.ts';
import type { FoeRegistryEntry } from './registry.ts';
import type { Box, Light, World } from './types.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import { FEN as D } from '../data/vesper.ts';
import { drawSinger } from '../world/fen-art.ts';

type Note = (typeof D.firstPhrase)[number] | (typeof D.lastPhrase)[number] | 'answer' | 'orb' | 'sweep' | 'return';
type Kind = keyof typeof D.hp;
/** The columns of the hall Maera floods: her own, or the ring of the Colosseum (T-146). */
let hall: readonly [gate: number, exit: number] = [D.gate, D.exit];
export function setHall(gate: number = D.gate, exit: number = D.exit): void {
  hall = [gate, exit];
}
const shards = ['#ffe8a8', '#d39052', '#72fbd7', '#478397'] as const;
export class Singer extends Foe {
  readonly kind: Kind;
  second = false;
  pattern = 0;
  echoed = false;
  target = 0;
  move: Note = 'pillar';
  private drift = 0;

  private caught = false;
  private rang = false;
  // The first blow against a casting bell rings it. The answer belongs to the same phrase.
  get warded() {
    return this.isBoss && this.rang && (this.state === 'warn' || this.state === 'strike');
  }
  reduced = false;
  constructor(kind: Kind, x: number, y: number, rng: Rng) {
    super(x, y, rng, D.hp[kind], kind === 'maera' ? 'sealed' : 'seek');
    this.kind = kind;
    this.damage = D.damage[kind];
  }
  override get isBoss() {
    return this.kind === 'maera';
  }
  override get brawls() {
    return this.isBoss;
  }
  wake() {
    this.set('wake');
  }
  hurtbox() {
    if (this.warded || this.dead || this.kind === 'vent' || ['sealed', 'wake', 'dirge'].includes(this.state))
      return null;
    const w = this.isBoss ? 26 : 16,
      h = this.isBoss ? 45 : 26;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }
  // Reserve a clear path before the tell. Neither aim nor travel changes mid-flight.
  private lanes: number[] = [];
  get paths(): readonly number[] {
    return this.lanes;
  }
  private traceLane(dir: number, w: World) {
    const { range, size, low } = D.lantern;
    let distance = 0;
    while (distance < range && !w.solidAt(this.x + dir * (distance + 1 + size / 2), this.y - low)) distance++;
    return distance * dir;
  }
  get warning() {
    if (this.move === 'orb' || this.move === 'lanterns') return D.lantern.warning;
    if (this.move === 'return') return D.lantern.turn;
    if (this.move === 'sweep') return D.sweep.warning;
    if (this.move === 'answer') return D.returnWarning;
    if (this.move === 'bellfall') return D.bellfall.warning;
    if (this.move === 'tide') return D.tide.warning;
    return this.second ? D.secondWarning : D.warning;
  }
  get duration() {
    if (this.move === 'orb' || this.move === 'lanterns' || this.move === 'return') return D.lantern.travel;
    if (this.move === 'sweep') return D.sweep.duration;
    if (this.move === 'tide') return D.tide.travel;
    if (this.move === 'bellfall') return D.bellfall.fall + D.bellfall.grounded;
    return this.move === 'rush' ? D.rush : D.pulse;
  }
  get recovery() {
    if (this.kind === 'vent') return D.ventRest;
    if (this.echoed) return this.move === 'bellfall' ? D.bellfall.stagger : D.silence;
    return this.second ? D.fast : D.recover;
  }
  /** The preview and damaging rectangles always share the same locked aim. */
  zones(): Box[] {
    if (this.move === 'sweep') {
      const { radius, height } = D.sweep;
      return [{ x: this.x - radius, y: this.y - height, w: 2 * radius, h: height }];
    }
    if (this.move === 'orb' || this.move === 'lanterns' || this.move === 'return') {
      const { size, low, high } = D.lantern;
      const k = this.state === 'warn' ? 0 : Math.min(1, this.t / this.duration);
      const returning = this.move === 'return';
      return this.lanes.map((lane) => ({
        x: this.x + lane * (returning ? 1 - k : k) - size / 2,
        y: this.y - (returning ? high : low) - size / 2,
        w: size,
        h: size,
      }));
    }
    if (this.move === 'bellfall') {
      const { width, height, fall } = D.bellfall;
      const top = this.y - height - D.bellfall.drop * (1 - Math.min(1, this.t / fall) ** 2);
      return [
        {
          x: this.target - width / 2,
          y: this.state === 'warn' ? 0 : top,
          w: width,
          h: this.state === 'warn' ? this.y : height,
        },
      ];
    }
    if (this.move === 'tide') {
      const { width, height, distance, travel } = D.tide;
      const offset = distance * (this.state === 'warn' ? 1 : Math.max(0, 1 - this.t / travel));
      return [-1, 1].map((d) => ({ x: this.target + d * offset - width / 2, y: this.y - height, w: width, h: height }));
    }
    if (this.move === 'toll')
      return [{ x: (hall[0] + 1) * 16, y: this.y - D.wave, w: (hall[1] - hall[0] - 1) * 16, h: D.wave }];
    if (this.move === 'rush') {
      const width = this.state === 'strike' ? 24 : D.lunge * D.rush + 24;
      return [{ x: this.x - 12 - (this.facing < 0 ? width - 24 : 0), y: this.y - 22, w: width, h: 22 }];
    }
    const h = this.kind === 'vent' ? D.wave : this.y;
    return (this.move === 'answer' ? [-1.5, -0.5, 0.5, 1.5] : this.move === 'choir' ? [-1, 0, 1] : [0]).map((i) => ({
      x: this.target + i * D.step - D.column / 2,
      y: this.y - h,
      w: D.column,
      h,
    }));
  }
  override attackBox(target?: Box) {
    return this.state === 'strike'
      ? (this.zones().find((b) => !target || (b.x < target.x + target.w && b.x + b.w > target.x)) ?? null)
      : null;
  }
  update(dt: number, w: World) {
    this.reduced = w.reduced;
    this.flash = Math.max(0, this.flash - dt);
    if (this.dead) {
      this.t += dt;
      this.gone = this.t >= D.fade;
      return;
    }
    if (!w.playerActive || this.state === 'sealed') return;
    this.t += dt;
    const px = w.player.x + w.player.w / 2,
      dx = px - this.x;
    const vent = this.kind === 'vent';
    const walk = (speed: number) => {
      const next = this.x + this.facing * speed * dt;
      if (!w.solidAt(next + 12 * this.facing, this.y - 6)) this.x = next;
    };
    switch (this.state) {
      case 'wake':
      case 'dirge':
        if (this.state === 'dirge') {
          const k = Math.min(1, this.t / D.dirge);
          this.x += this.drift * (k - Math.max(0, (this.t - dt) / D.dirge));
        }
        if (this.t >= (this.state === 'wake' ? D.wake : D.dirge)) this.set('seek');
        break;
      case 'seek':
        if (!this.isBoss && Math.abs(dx) > (vent ? D.ventNotice : D.notice)) return;
        // A sealed vault blocks a singer's line to the point marked under the player.
        if (this.kind === 'cantor' && w.solidAt(px, this.y - 36)) return;
        this.facing = dx < 0 ? -1 : 1;
        const nextSweep = this.kind === 'skiff' && this.pattern % 2 === 1;
        if (this.kind === 'skiff' && Math.abs(dx) > (nextSweep ? D.sweep.radius : D.reach)) {
          walk(D.stride);
          return;
        }
        if (this.pursuit) {
          const vx = this.pursuit.velocity(this, dx, dt, w);
          if (vx) this.facing = Math.sign(vx);
          walk(Math.abs(vx));
          this.facing = dx < 0 ? -1 : 1;
        }
        if (this.isBoss && !(this.second && this.pattern === 0) && Math.abs(dx) > D.reach && this.t < D.fast) {
          if (!this.pursuit) walk(D.stride);
          return;
        }
        if (this.isBoss && !this.unhurried) return;
        this.target = vent ? this.x : px;
        const phrase = this.second ? D.lastPhrase : D.firstPhrase;
        this.move = this.isBoss ? phrase[this.pattern++ % phrase.length] : this.kind === 'skiff' ? 'rush' : 'pillar';
        if (this.kind === 'skiff') {
          this.pattern++;
          if (nextSweep) this.move = 'sweep';
        }
        if (this.kind === 'cantor') {
          if (!this.pattern && Math.abs(dx) > D.reach) this.pattern = 1;
          if (this.pattern++ % 2 === 1) this.move = 'orb';
        }
        if (this.move === 'orb' || this.move === 'lanterns') {
          this.lanes = (this.isBoss ? [-1, 1] : [this.facing])
            .map((d) => this.traceLane(d, w))
            .filter((d) => Math.abs(d) >= D.lantern.size);
          if (!this.lanes.length) this.move = 'pillar';
        }
        if (this.move === 'rush' && Math.abs(dx) > D.lunge * D.rush) this.move = 'pillar';
        this.rang = false;
        this.caught = false;

        this.set('warn');
        w.sfx(
          this.move === 'sweep'
            ? 'metal'
            : this.move === 'lanterns' || this.move === 'orb'
              ? 'undertow'
              : this.move === 'bellfall'
                ? 'bellChain'
                : this.move === 'tide'
                  ? 'undertow'
                  : this.move === 'toll'
                    ? 'deepBell'
                    : 'reedBell',
        );
        break;
      case 'warn':
        if (this.t >= this.warning) {
          this.set('strike');
          if (this.move === 'return') {
            for (const b of this.zones()) w.burst(b.x + b.w / 2, b.y + b.h / 2, 5, shards, 48, 3);
          } else if (this.move !== 'bellfall' && this.move !== 'tide') {
            w.burst(
              this.move === 'orb' || this.move === 'lanterns' || this.move === 'sweep' ? this.x : this.target,
              this.y,
              10,
              shards,
              74,
              3,
            );
          }
          w.sfx(this.move === 'rush' || this.move === 'sweep' ? 'swing' : 'deepBell');
        }
        break;
      case 'strike':
        if (this.move === 'rush') walk(D.lunge);

        if (this.move === 'bellfall' && this.t >= D.bellfall.fall && this.t - dt < D.bellfall.fall) {
          this.caught = Math.abs(this.target - this.x) <= D.bellfall.width / 2;
          w.sfx('clang');
          w.burst(this.target, this.y, 16, shards, 92, 4);
          w.shake(0.14);
        }
        if (this.t >= this.duration) {
          if (this.move === 'lanterns') {
            this.move = 'return';
            this.set('warn');
            w.sfx('answerBell');
            return;
          }
          if (this.move === 'choir') {
            this.move = 'answer';
            this.set('warn');
            w.sfx('answerBell');
            return;
          }
          if (this.move === 'tide') w.burst(this.target, this.y, 14, shards, 70, 3);
          this.echoed = (this.move === 'toll' && w.player.y + w.player.h < this.y - D.wave) || this.caught;
          if (this.echoed) {
            w.sfx('reedBell');
            w.burst(this.x, this.y - 26, 16, shards, 56, 3);
          }
          this.set('rest');
        }
        break;
      case 'rest':
        if (this.t >= this.recovery) {
          this.echoed = false;
          this.set('seek');
        }
    }
  }
  hit(dmg: number, _dir: number, w: World) {
    if (!this.hurtbox()) return false;
    if (this.isBoss && (this.state === 'warn' || this.state === 'strike')) {
      this.rang = true;
      w.sfx('reedBell');
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.12;
    w.burst(this.x, this.y - 18, 6, shards, 47, 3);
    if (this.isBoss && !this.second && this.hp <= this.maxHp * D.toll) {
      this.echoed = false;
      this.second = true;
      this.hp = this.maxHp * D.toll;
      this.pattern = 0;
      this.drift = (this.x < (hall[0] + 1 + hall[1]) * 8 ? 1 : -1) * D.retreat;
      this.set('dirge');
      w.sfx('deepBell');
      w.shake(0.22);
    } else if (!this.hp) {
      this.dead = true;
      this.set('fall');
      w.burst(this.x, this.y - 18, this.isBoss ? 42 : 12, shards, 90, 4);
      if (!this.isBoss) w.drop(this.x, this.y - 10, D.souls, D.flask);
      w.sfx(this.isBoss ? 'deepBell' : 'bones');
    }
    return true;
  }
  override lights(out: Light[]) {
    out.push([this.x, this.y - 15, this.isBoss ? 64 : 29, 0.72]);
  }
  draw(r: Renderer, x: number, y: number, time: number) {
    drawSinger(r.ctx, this, x, y, (this.reduced ? 0 : time) + this.phase);
  }
}
export const SINGERS: FoeRegistryEntry[] = (Object.keys(D.hp) as Kind[]).map((kind) => ({
  def: { kind },
  create: (x, y, ctx) => new Singer(kind, x, y, ctx.rng),
}));
