/**
 * Sorenna, Keeper of the Stopped Sky (Realm III). Six moves, each with its own light and its own answer:
 *
 *  - Crescent Cut: she blinks to the wanderer's side and cuts. Step back or dash through; later she cuts twice.
 *  - Falling Constellation: stars fall in a row across the dome. Every other lane is safe, then they trade places.
 *  - Orrery Rings: planets wheel about her, out and in. Jump them or stand outside.
 *  - Ray of Noon: a pillar of light crosses the dome. Dash through it.
 *  - Eclipse: she draws everything in, then the dark bursts. Run; in the last sky it rings twice, so run back.
 *  - Star Dive: she falls on a marked spot and sends a wave each way, then lies open the longest.
 *
 * Twice the sky turns: she is out of reach, every attack ends, and the next phrase begins.
 */
import { Foe } from './foes.ts';
import { disc, drag, STARLIGHT } from './stars.ts';
import { overlap, type Box, type Light, type World } from './types.ts';
import type { FoeRegistryEntry } from './registry.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import { SORENNA as D } from '../data/stjernheim.ts';
import { DOME } from '../world/stjernheim.ts';
import { drawSorenna } from '../world/star-art.ts';

export type Verse = 'crescent' | 'starfall' | 'orrery' | 'noon' | 'eclipse' | 'dive';
const T = 16;
export let LEFT = (DOME.gates[0] + 1) * T;
export let RIGHT = DOME.gates[1] * T;
/** The floor she dances on (px): her dome, or the ring of the Colosseum (T-146). */
export function setStage(left = (DOME.gates[0] + 1) * T, right = DOME.gates[1] * T): void {
  LEFT = left;
  RIGHT = right;
}

export class Sorenna extends Foe {
  readonly kind = 'sorenna';
  move: Verse = 'crescent';
  /** 0, 1, 2: how far the sky has turned. */
  sky: 0 | 1 | 2 = 0;
  /** Locked aim: a column for the dive, the side a sweep starts from, the first lane of the falling stars. */
  target = 0;
  side = 1;
  /** Which cut, volley or ring of the current move this is. */
  beat = 0;
  turnIndex = 0;
  reduced = false;
  override get brawls(): boolean {
    return true;
  }

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, D.hp, 'sealed');
    this.damage = D.damage;
  }

  override get isBoss(): boolean {
    return true;
  }

  wake(): void {
    if (this.state === 'sealed') this.set('wake');
  }

  /** Out of reach while she wakes, while the sky turns and while she is between two places. */
  get untouchable(): boolean {
    return this.dead || ['sealed', 'wake', 'turn', 'blink'].includes(this.state) || (this.move === 'dive' && this.state === 'warn');
  }

  hurtbox(): Box | null {
    if (this.untouchable) return null;
    const { width, height } = D.hurtbox;
    return { x: this.x - width / 2, y: this.y - height, w: width, h: height };
  }

  /** How many times this move sounds before she rests. */
  get beats(): number {
    if (this.move === 'crescent') return this.sky === 0 ? 1 : 2;
    if (this.move === 'starfall') return this.sky === 0 ? 1 : 2;
    if (this.move === 'noon') return this.sky === 2 ? 2 : 1;
    if (this.move === 'eclipse') return this.sky === 2 ? 2 : 1;
    return 1;
  }

  get warnTime(): number {
    if (this.move === 'crescent' && this.beat > 0) return D.crescent.gap;
    if (this.move === 'eclipse' && this.beat > 0) return D.eclipse.corona;
    return D[this.move].warn;
  }
  get strikeTime(): number {
    if (this.move === 'starfall') return D.starfall.every * (this.lanes().length - 1) + D.starfall.live;
    if (this.move === 'dive') return D.dive.strike + D.dive.wave;
    return D[this.move].strike;
  }
  get restTime(): number {
    return this.move === 'dive' ? D.dive.rest : D.rest[this.sky]!;
  }

  /** The columns of this volley, in the order they fall. The other volley takes the gaps. */
  lanes(): number[] {
    const { step } = D.starfall;
    const out: number[] = [];
    for (let x = LEFT + step / 2 + (this.beat % 2 === (this.side > 0 ? 0 : 1) ? 0 : step); x < RIGHT - 8; x += step * 2) out.push(x);
    return this.side > 0 ? out : out.reverse();
  }

  /** Where the planets are at a moment of the move. */
  planets(t: number): Array<readonly [number, number]> {
    const { from, to, spin, strike, centre } = D.orrery;
    const count = D.orrery.count[this.sky]!;
    const k = Math.sin(Math.PI * Math.min(1, Math.max(0, t) / strike)) ** 0.8;
    const r = from + (to - from) * k;
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + this.side * spin * t + 0.4;
      return [this.x + Math.cos(a) * r, Math.min(this.y - 7, this.y - centre + Math.sin(a) * r * 0.32)] as const;
    });
  }

  /** Where the pillar of noon stands at a moment of the sweep. */
  noonX(t: number): number {
    const k = Math.min(1, Math.max(0, t) / D.noon.strike);
    const a = this.side > 0 ? LEFT + 8 : RIGHT - 8;
    const b = this.side > 0 ? RIGHT - 8 : LEFT + 8;
    return a + (b - a) * k;
  }

  /** The boxes that hurt, or while she warns, the boxes that will. */
  zones(): Box[] {
    const live = this.state === 'strike';
    const { x, y } = this;
    switch (this.move) {
      case 'crescent': {
        const { reach, height } = D.crescent;
        return [{ x: this.facing > 0 ? x - 4 : x - reach + 4, y: y - height, w: reach, h: height }];
      }
      case 'starfall': {
        const { width, height, every, live: up } = D.starfall;
        return this.lanes()
          .filter((_, i) => !live || (this.t >= i * every && this.t < i * every + up))
          .map((cx) => ({ x: cx - width / 2, y: y - height, w: width, h: height }));
      }
      case 'orrery': {
        const { size } = D.orrery;
        return this.planets(live ? this.t : 0).map(([px, py]) => ({ x: px - size / 2, y: py - size / 2, w: size, h: size }));
      }
      case 'noon': {
        const { width } = D.noon;
        return [{ x: this.noonX(live ? this.t : 0) - width / 2, y: 0, w: width, h: y }];
      }
      case 'eclipse': {
        const { radius, safe, outer } = D.eclipse;
        if (this.beat === 0) return disc(x, y - 22, radius);
        // The corona: everywhere but beside her.
        return [
          { x: x - outer, y: y - 60, w: outer - safe, h: 60 },
          { x: x + safe, y: y - 60, w: outer - safe, h: 60 },
        ];
      }
      case 'dive': {
        const { width, height, strike, speed, size, wave } = D.dive;
        const landing = { x: this.target - width / 2, y: y - height, w: width, h: height };
        if (!live || this.t < strike) return [landing];
        const d = width / 2 + (this.t - strike) * speed;
        if (this.t - strike > wave) return [];
        return [-1, 1].map((s) => ({ x: this.target + s * d - size / 2, y: y - size, w: size, h: size }));
      }
    }
  }

  override attackBox(target?: Box): Box | null {
    if (this.state !== 'strike') return null;
    const zones = this.zones();
    return (target ? zones.find((z) => overlap(z, target)) : zones[0]) ?? null;
  }

  update(dt: number, w: World): void {
    this.reduced = w.reduced;
    this.flash = Math.max(0, this.flash - dt);
    if (this.dead) {
      this.t += dt;
      this.gone = this.t >= D.fade;
      return;
    }
    if (this.state === 'sealed' || (!w.playerActive && this.state !== 'strike')) return;
    this.t += dt;
    const px = w.player.x + w.player.w / 2;
    const dx = px - this.x;
    switch (this.state) {
      case 'wake':
        if (this.t >= D.wake) this.set('seek');
        break;
      case 'turn': {
        // Back to the middle of the dome while the sky moves.
        const mid = (LEFT + RIGHT) / 2;
        this.x += (mid - this.x) * Math.min(1, dt * 3);
        if (this.t >= D.turn) this.set('seek');
        break;
      }
      case 'seek': {
        this.facing = dx < 0 ? -1 : 1;
        const far = Math.abs(dx) > D.keep;
        if (this.pursuit) this.step(this.pursuit.velocity(this, dx, dt, w) * dt);
        else if (far && this.t < D.seek) this.step(this.facing * D.stride * dt);
        if ((!far || this.t >= D.seek) && this.unhurried) this.begin(this.next(), px, w);
        break;
      }
      case 'blink':
        if (this.t >= D.crescent.blink) {
          this.x = this.target;
          this.facing = px < this.x ? -1 : 1;
          w.burst(this.x, this.y - 22, 10, STARLIGHT, 70, 3);
          this.set('warn');
        }
        break;
      case 'warn':
        if (this.move === 'eclipse' && this.beat === 0) drag(w, this.x, D.eclipse.pull, dt);
        // The mark follows until it locks; she is above the dome by then.
        if (this.move === 'dive') {
          if (this.t < D.dive.warn - D.dive.lock) this.target = clamp(px, 26);
          this.x = this.target;
        }
        if (this.t >= this.warnTime) this.strike(w);
        break;
      case 'strike':
        if (this.t >= this.strikeTime) this.finish(px, w);
        break;
      case 'rest':
        if (this.t >= this.restTime) this.set('seek');
        break;
    }
  }

  private step(d: number): void {
    this.x = clamp(this.x + d, 18);
  }

  private next(): Verse {
    const phrase = D.phrases[this.sky]!;
    return phrase[this.turnIndex++ % phrase.length]!;
  }

  begin(move: Verse, px: number, w: World): void {
    this.move = move;
    this.damage = move === 'dive' || move === 'eclipse' ? D.great : D.damage;
    this.beat = 0;
    this.side = px < (LEFT + RIGHT) / 2 ? -1 : 1;
    if (move === 'crescent') this.blink(px);
    else {
      this.target = clamp(px, 26);
      this.set('warn');
    }
    w.sfx(move === 'crescent' ? 'dash' : move === 'eclipse' ? 'undertow' : move === 'dive' ? 'gust' : move === 'orrery' ? 'answerBell' : move === 'noon' ? 'charge' : 'chime');
  }

  /** To the far side of the wanderer when there is room, else the near one. */
  private blink(px: number): void {
    const { stand } = D.crescent;
    const s = px < this.x ? -1 : 1;
    const beyond = px + s * stand;
    this.target = beyond > LEFT + 16 && beyond < RIGHT - 16 ? beyond : clamp(px - s * stand, 16);
    this.set('blink');
  }

  private strike(w: World): void {
    this.set('strike');
    if (this.move === 'eclipse') {
      w.sfx(this.beat === 0 ? 'thud' : 'flare');
      w.shake(0.2);
      w.burst(this.x, this.y - 22, 26, STARLIGHT, 170, 3);
    } else if (this.move === 'dive') {
      this.x = this.target;
      w.sfx('slam');
      w.shake(0.22);
      w.burst(this.x, this.y - 3, 22, STARLIGHT, 130, 4);
    } else if (this.move === 'noon' || this.move === 'starfall') w.sfx('lightCast');
    else if (this.move === 'orrery') w.sfx('gust');
    else w.sfx('blade');
  }

  private finish(px: number, w: World): void {
    this.beat++;
    if (this.beat < this.beats) {
      if (this.move === 'crescent') this.facing = px < this.x ? -1 : 1;
      if (this.move === 'noon') this.side = -this.side;
      this.set('warn');
      w.sfx(this.move === 'eclipse' ? 'answerBell' : 'chime');
      return;
    }
    this.beat = this.beats - 1;
    this.set('rest');
  }

  hit(dmg: number, _dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    const floor = this.sky < 2 ? D.hp * D.turns[this.sky]! : 0;
    this.hp = Math.max(floor, this.hp - dmg);
    this.flash = 0.12;
    w.burst(this.x, this.y - 24, 6, STARLIGHT, 70, 3);
    if (this.hp > floor) return true;
    if (this.sky < 2) {
      this.sky = (this.sky + 1) as 1 | 2;
      this.turnIndex = 0;
      this.set('turn');
      w.sfx('aldricPhase');
      w.shake(0.24);
      w.burst(this.x, this.y - 24, 34, STARLIGHT, 160, 3, 1);
      return true;
    }
    this.dead = true;
    this.set('fall');
    w.sfx('portal');
    w.burst(this.x, this.y - 24, 46, STARLIGHT, 140, 3, 1.3);
    return true;
  }

  override lights(out: Light[]): void {
    out.push([this.x, this.y - 24, this.state === 'warn' ? 90 : 70, 0.85]);
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    drawSorenna(r.ctx, this, camX, camY, (this.reduced ? 0 : time) + this.phase);
  }
}

const clamp = (x: number, pad: number) => Math.max(LEFT + pad, Math.min(RIGHT - pad, x));

export const SORENNA_FOE: FoeRegistryEntry = { def: { kind: 'sorenna' }, create: (x, y, ctx) => new Sorenna(x, y, ctx.rng) };
