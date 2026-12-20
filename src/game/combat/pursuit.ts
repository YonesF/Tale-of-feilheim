import { COLOSSEUM } from '../data/colosseum.ts';
import { PURSUIT } from '../data/pursuit.ts';
import type { Foe } from './foes.ts';
import type { World } from './types.ts';

/** Host-only steering for one champion. Plans a fixed destination, never homes through a turn.
 * Only called from movement states. Existing body physics, tells and attack clocks stay in charge. */
export class Pursuit {
  private readonly style;
  private readonly left: number;
  private readonly right: number;
  private turn = 0;
  private remaining = 0;
  private target = 0;
  private speed = 0;
  private vx = 0;
  private state = '';
  private age = -1;

  constructor(kind: string, tile: number) {
    this.style = PURSUIT[kind as keyof typeof PURSUIT];
    this.left = COLOSSEUM.ring[0]! * tile + this.style.radius;
    this.right = (COLOSSEUM.ring[1]! + 1) * tile - this.style.radius;
  }

  private plan(x: number, dx: number, w: World): void {
    const { speed, beats, reach } = this.style;
    const dir = dx < 0 ? -1 : 1;
    const roll = w.rng.next();
    let beat = beats[this.turn++ % beats.length]!;
    // Close open ground first. Break the rhythm without chaining long retreats.
    if (Math.abs(dx) > reach + 125) beat = roll < 0.25 ? 'stalk' : 'rush';
    else if (roll < 0.18) beat = 'cross';
    const span = reach + 25 + 57 * w.rng.next();
    const offset = beat === 'cross' ? span : beat === 'withdraw' ? -span - 40 : -reach;
    this.target = Math.max(this.left, Math.min(this.right, x + dx + dir * offset));
    // When pinned, run through to open ground instead of pushing against the wall.
    if (Math.abs(this.target - x) < 23) {
      this.target = x + (x < (this.left + this.right) / 2 ? 1 : -1) * span;
    }
    this.speed = speed * (beat === 'stalk' ? 0.56 : beat === 'withdraw' ? 0.79 : 1) * (0.88 + w.rng.next() * 0.24);
    this.remaining = Math.min(1.08, 0.24 + Math.abs(this.target - x) / this.speed);
    if (beat === 'freeze') {
      this.speed = 0;
      this.remaining = 0.10 + w.rng.next() * 0.16;
    }
  }

  velocity(f: Foe, dx: number, dt: number, w: World): number {
    if (!w.playerActive || dt <= 0) return 0;
    if (this.state !== f.state || f.t < this.age) {
      this.vx = this.remaining = 0;
      this.state = f.state;
    }
    this.age = f.t;
    if (this.remaining <= 0) this.plan(f.x, dx, w);
    this.remaining -= dt;
    const gap = this.target - f.x;
    const a = this.style.acceleration;
    const want = Math.sign(gap) * Math.min(this.speed, Math.sqrt(2 * a * Math.abs(gap)));
    this.vx += Math.max(-a * dt, Math.min(a * dt, want - this.vx));
    if (Math.abs(gap) <= Math.max(2, Math.abs(this.vx * dt))) this.remaining = 0;
    const way = Math.sign(this.vx);
    const next = f.x + this.vx * dt;
    if ((next < this.left && way < 0) || (next > this.right && way > 0) ||
        w.solidAt(next + way * (this.style.radius - 1), f.y - 8)) {
      this.target = f.x - way * 100;
      this.remaining = 0.48;
      this.vx = 0;
    }
    return this.vx;
  }
}
