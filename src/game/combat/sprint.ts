/**
 * The run of a boss on its legs (T-150): what the hunters, the horrors and the vermin share. Data in data/gaits.ts.
 */
import { GAITS, HUNT, LEAP, type Gait, type Runner } from '../data/gaits.ts';
import { PHYS, type Body } from '../engine/physics.ts';
import { RUN_FRAMES } from '../world/gait.ts';
import type { World } from './types.ts';

export const gaitOf = (kind: string): Gait | undefined => (GAITS as Readonly<Record<string, Gait>>)[kind as Runner];
/** Whether it is `gap` away and should be running: it pulls up at `stop`, and sets off again a little further out. */
export const chases = (g: Gait, gap: number, going: boolean): boolean => gap > g.stop + (going ? 0 : HUNT.slack);
/** The picture of its stride after `ran` px. */
export const runFrame = (g: Gait, ran: number): number => Math.floor((ran / g.cycle) * RUN_FRAMES) % RUN_FRAMES;

/** The feet on the ground between two moments of a run: dust behind each step, and a sound for each whole stride. */
export function footfall(w: World, g: Gait, before: number, now: number, x: number, y: number, facing: number): void {
  if (g.row < 0) return;
  const half = g.cycle / 2;
  if (Math.floor(before / half) === Math.floor(now / half)) return;
  w.burst(x - facing * 14, y - 2, 2, ['#8a7a68', '#5d5248'], 34, 1, 0.4);
  if (g.step && Math.floor(before / g.cycle) !== Math.floor(now / g.cycle)) {
    w.sfx(g.step);
    if (g.step === 'thud') w.shake(0.05);
  }
}

/** The floor near `x` for feet at `y`, or null where nothing this heavy would go: a ledge, a step too high, a wall. */
export function tread(w: World, x: number, y: number, ahead: number, climb = 34): number | null {
  let ny = y;
  for (let dy = -64; dy <= 80; dy += 4)
    if (w.solidAt(x, y + dy) && !w.solidAt(x, y + dy - 4)) {
      ny = Math.floor((y + dy) / 16) * 16;
      break;
    }
  return Math.abs(ny - y) > climb || !w.groundAt(x, ny + 3) || w.solidAt(x, ny - 24) || w.solidAt(x + ahead, ny - 40) ? null : ny;
}

// ── Ledges (T-153): what a boss that changes level needs. A ledge is ground that is not solid. ──
/** Whether feet at (x, y) stand on a ledge and not on the floor. */
export const onLedge = (w: World, x: number, y: number): boolean => w.groundAt(x, y + 2) && !w.solidAt(x, y + 2);
/** The top of the lowest ledge over feet at (x, y) within a jump's reach, or null. */
export function ledgeOver(w: World, x: number, y: number, reach: number = LEAP.reach): number | null {
  for (let yy = y - 14; yy >= y - reach; yy -= 4) if (w.groundAt(x, yy) && !w.solidAt(x, yy)) return Math.floor(yy / 16) * 16;
  return null;
}
/** The ledge or floor the wanderer's feet (at x, y) stand on, or null in the air. */
export function standAt(w: World, x: number, y: number): number | null {
  return w.groundAt(x, y + 2) && !w.groundAt(x, y - 6) ? Math.floor((y + 2) / 16) * 16 : null;
}
/** Straight up through the ledge whose top is `top`, to land on it. */
export function vault(b: Body, top: number): void {
  b.vy = -Math.sqrt(2 * PHYS.gravity * (b.y + b.h - top + LEAP.spare));
  b.grounded = false;
}
/** Down through the ledge under its feet. */
export function sink(b: Body): void {
  b.y += 1.5;
  b.grounded = false;
}

/**
 * What a boss that changes level keeps (T-153), as plain fields of its own so that they travel with it online: how
 * long the wanderer has stood on another level, the crouch left before it jumps, the ledge it jumps to (-1: it lets
 * itself down; a number always, so it reaches a guest's game both ways), and the wait before the next change.
 */
export interface Climber { heed: number; crouch: number; rise: number; again: number }

/** The crouch before a change of level: the dust at its feet is the warning. */
export function bend(c: Climber, w: World, x: number, y: number, to: number | null): void {
  c.rise = to ?? -1;
  c.crouch = LEAP.tell;
  w.burst(x, y - 2, 6, ['#8a7a68', '#5d5248'], 40, 1, 0.45);
}

/**
 * After the wanderer onto a ledge or down from one. Feet at (x, y); the wanderer's are (x + dx, y + dy). Returns the
 * way to walk meanwhile (-1, 0, 1), or null to go on as ever.
 */
export function follow(c: Climber, b: Body, dt: number, w: World, x: number, y: number, dx: number, dy: number): -1 | 0 | 1 | null {
  c.again = Math.max(0, c.again - dt);
  if (c.crouch > 0) {
    if ((c.crouch -= dt) <= 0) {
      if (c.rise < 0) sink(b);
      else vault(b, c.rise);
      w.sfx('jump');
      c.again = LEAP.again;
      c.heed = 0;
    }
    return 0;
  }
  if (!b.grounded) return 0;
  const up = dy < -LEAP.level;
  const down = dy > LEAP.level;
  // A hop does not make it forget: its heed runs down as slowly as it built.
  c.heed = up || down ? c.heed + dt : Math.max(0, c.heed - dt);
  if ((!up && !down) || c.heed < LEAP.heed || c.again > 0) return null;
  if (down) {
    if (!onLedge(w, x, y)) return null;
    bend(c, w, x, y, null);
    return 0;
  }
  // Up: under the very ledge the wanderer stands on, it jumps; else it walks until it is.
  const top = ledgeOver(w, x, y);
  if (top !== null && Math.abs(top - (y + dy)) <= 8) {
    bend(c, w, x, y, top);
    return 0;
  }
  if (Math.abs(dx) > LEAP.under) return dx > 0 ? 1 : -1;
  // Right under a wanderer who stands at the very end of a ledge: a step further in under it.
  for (const s of [-1, 1] as const) {
    const beside = ledgeOver(w, x + s * LEAP.step, y);
    if (beside !== null && Math.abs(beside - (y + dy)) <= 8) return s;
  }
  return null;
}

/** While it is busy with a blow it still notices where the wanderer stands. */
export function notice(c: Climber, dt: number, dy: number): void {
  c.again = Math.max(0, c.again - dt);
  c.heed = Math.abs(dy) > LEAP.level ? c.heed + dt : Math.max(0, c.heed - dt);
}

/** Stopped at a ledge's end while walking `dir` after a wanderer who is `dx` further that way: down it goes. */
export function edge(c: Climber, b: Body, w: World, x: number, y: number, dir: number, dx: number): void {
  if (Math.sign(dir) === Math.sign(dx) && Math.abs(dx) > LEAP.level && b.grounded && c.crouch <= 0 && c.again <= 0 && onLedge(w, x, y)) bend(c, w, x, y, null);
}

/** The ledge or floor under a body, in the air or not: the first ground below its feet, under either foot (T-153). */
export function groundUnder(w: World, b: Body): { y: number; x: number } {
  const feet = b.y + b.h;
  for (let yy = feet; yy < feet + 240; yy += 2) for (const x of [b.x + b.w / 2, b.x + 0.25, b.x + b.w - 0.25]) if (w.groundAt(x, yy + 2)) return { y: Math.floor((yy + 2) / 16) * 16, x };
  return { y: feet, x: b.x + b.w / 2 };
}
