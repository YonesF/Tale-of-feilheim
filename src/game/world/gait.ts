/**
 * How a leg runs (T-150): one piece of arithmetic for everything that paints a running boss, the bake scripts as well as
 * the painters in the game. Pure; `u` is the moment of the stride, 0 to 1, and wraps.
 */

/** Pictures to a stride in every running sheet. */
export const RUN_FRAMES = 8;

/** A foot's place from where it rests: down, it is carried back with the ground; then it swings forward, lifted. */
export function gait(u: number, reach: number, lift: number, duty = 0.42): [x: number, y: number] {
  const k = ((u % 1) + 1) % 1;
  if (k < duty) return [reach * (1 - (2 * k) / duty), 0];
  const v = (k - duty) / (1 - duty);
  return [reach * (2 * v * v * (3 - 2 * v) - 1), -lift * Math.sin(Math.PI * v)];
}

/** The joint between two bones `a` and `b` long, from (x0, y0) down to (x1, y1): bent ahead (1) or behind (-1). */
export function joint(x0: number, y0: number, x1: number, y1: number, a: number, b: number, bend: 1 | -1): [x: number, y: number] {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const k = Math.min(d, a + b);
  const m = (a * a - b * b + k * k) / (2 * k);
  const h = Math.sqrt(Math.max(0, a * a - m * m));
  return [x0 + (dx / d) * m + (dy / d) * h * bend, y0 + (dy / d) * m - (dx / d) * h * bend];
}

/** Spider legs alternate across the body with the rear pair leading each wave.
 * Each foot holds for slightly over half a cycle, giving the next leg time to take weight. */
export function widowStep(u: number, i: number, near: boolean, cycle: number): [number, number] {
  const duty = 0.54;
  const phase = u + ((i + Number(near)) % 2) * 0.5 - i * 0.045;
  return gait(phase, cycle * duty / 2, [17, 12, 15, 22][i]!, duty);
}
