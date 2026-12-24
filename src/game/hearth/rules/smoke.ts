/** Fires, and the chimneys over them (T-176). */
import { objOf } from '../data/objects.ts';
import type { Placed, World } from '../world.ts';

/** Whether a thing burns now. */
export const burns = (t: Placed): boolean => { const o = objOf(t.k); return !t.d?.out && (!o.machine || !!t.d?.on) && (t.k !== 'camp-ring' || !!t.d?.lit) && (o.tags.includes('fire') || t.k.endsWith('-torch') || t.k === 'hearth' || t.k === 'brazier'); };
/** Which chimneys have a fire somewhere under them: nine tiles to either side, twenty-two down. */
export function smoking(w: World): Set<number> {
  const out = new Set<number>();
  const pots = [...w.things.values()].filter((t) => objOf(t.k).tags.includes('chimney'));
  if (!pots.length) return out;
  const fires = [...w.things.values()].filter((t) => burns(t) && !t.k.endsWith('-torch'));
  for (const t of pots) if (fires.some((f) => Math.abs(f.c + objOf(f.k).w / 2 - t.c - 0.5) <= 9 && f.r > t.r && f.r - t.r < 22)) out.add(t.id);
  return out;
}
/** Smoke can be seen from the road: one more of the lost for each chimney that smokes, up to two. */
export const beckons = (w: World): number => Math.min(2, smoking(w).size);
