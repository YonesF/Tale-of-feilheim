/**
 * Game feel: hitstop (a few frozen frames on impact), trauma-based screen
 * shake and brief slow motion. Shake is skipped while the player has turned
 * it off or motion is reduced (checked on every frame, so Settings apply at
 * once); hitstop and slow motion stay because they do not move the picture.
 */
export class Feel {
  /** Seconds of frozen simulation left. */
  hitstop = 0;
  private trauma = 0;
  private slowT = 0;
  private slowScale = 1;
  /** Playing with others (T-143): the world is everyone's, so no blow may freeze or slow it. */
  shared = false;
  private readonly noShake: () => boolean;

  /** `noShake`: true, or a check made on every shake and frame (T-009 settings). */
  constructor(noShake: boolean | (() => boolean)) {
    this.noShake = typeof noShake === 'function' ? noShake : () => noShake;
  }

  stop(seconds: number): void {
    if (!this.shared) this.hitstop = Math.max(this.hitstop, seconds);
  }

  shake(amount: number): void {
    if (!this.noShake()) this.trauma = Math.min(1, this.trauma + amount);
  }

  slowmo(seconds: number, scale: number): void {
    if (this.shared) return;
    this.slowT = Math.max(this.slowT, seconds);
    this.slowScale = scale;
  }

  /** Multiplier for the simulation step (1 normally). */
  get timeScale(): number {
    return this.slowT > 0 ? this.slowScale : 1;
  }

  update(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    if (this.slowT > 0) this.slowT -= dt;
  }

  /** Whole-pixel camera offset for this frame. */
  offset(t: number): [number, number] {
    if (this.trauma <= 0 || this.noShake()) return [0, 0];
    const s = this.trauma * this.trauma * 4;
    return [Math.round(Math.sin(t * 71.3) * s), Math.round(Math.cos(t * 53.9) * s * 0.75)];
  }

  reset(): void {
    this.hitstop = 0;
    this.trauma = 0;
    this.slowT = 0;
  }
}
