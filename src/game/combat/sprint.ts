/**
 * The run of a boss on its legs (T-150): what the hunters, the horrors and the vermin share. Data in data/gaits.ts.
 */
import { GAITS, HUNT, type Gait, type Runner } from '../data/gaits.ts';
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
