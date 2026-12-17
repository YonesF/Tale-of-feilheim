/**
 * What a boss's art leaves on you (T-151): webs, poison, cold, silence ... Each game keeps its own wanderer's. Nothing here
 * draws on the DOM; rules in data/arts.ts. Dashing tears you out of what only holds or slows.
 */
import { AILS, AIL_KEYS, type Ail, type AilRule } from '../data/arts.ts';

const rule = (a: Ail): AilRule => AILS[a];
/** A dash breaks these. */
const TORN: readonly Ail[] = ['web', 'mire', 'chill'];
/** After one of these lets go there is a breath before another can take hold, so nobody is held for good (s). */
const HOLDS: readonly Ail[] = ['root', 'stone', 'web'];
const BREATH = 1.6;

export class Ails {
  private readonly left = new Map<Ail, number>();
  private readonly ticks = new Map<Ail, number>();
  private free = 0;

  has(a: Ail): boolean {
    return (this.left.get(a) ?? 0) > 0;
  }
  /** Each that holds, and what is left of it (0 to 1). */
  get list(): [Ail, number][] {
    return AIL_KEYS.filter((a) => this.has(a)).map((a) => [a, this.left.get(a)! / rule(a).time]);
  }

  /** Takes hold. Returns whether it was not there before, to be told of. */
  take(a: Ail): boolean {
    const hold = HOLDS.includes(a);
    const had = this.has(a);
    if (hold && !had && this.free > 0) return false;
    // Holding lasts as long as it lasts; only what wears on you is renewed.
    if (hold && had) return false;
    this.left.set(a, rule(a).time);
    if (!had && rule(a).tick) this.ticks.set(a, rule(a).tick!);
    return !had;
  }

  /** Returns the hearts lost this step. */
  update(dt: number): number {
    this.free = Math.max(0, this.free - dt);
    let lost = 0;
    for (const [a, t] of this.left) {
      const now = t - dt;
      const every = rule(a).tick;
      if (every) {
        const k = this.ticks.get(a)! - dt;
        if (k <= 0) lost++;
        this.ticks.set(a, k <= 0 ? k + every : k);
      }
      if (now > 0) this.left.set(a, now);
      else {
        this.left.delete(a);
        if (HOLDS.includes(a)) this.free = BREATH;
      }
    }
    return lost;
  }

  dashed(): void {
    for (const a of TORN) this.left.delete(a);
  }
  clear(): void {
    this.left.clear();
    this.ticks.clear();
    this.free = 0;
  }

  /** Shares of your own speed and jump. */
  get speed(): number {
    return this.worst('speed');
  }
  get jump(): number {
    return this.worst('jump');
  }
  private worst(k: 'speed' | 'jump'): number {
    let v = 1;
    for (const a of this.left.keys()) v = Math.min(v, rule(a)[k] ?? 1);
    return v;
  }
}
