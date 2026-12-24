/** Which tool to use, so that nobody has to think about it (T-177). */
import { itemOf, type Item } from '../data/items.ts';
import type { Slot } from '../world.ts';
/** The best axe or pick in a bag that bites at least so hard; the quicker of two that bite alike. */
export function bestTool(bag: readonly Slot[], kind: 'axe' | 'pick', need: number): Item | null {
  let best: Item | null = null;
  for (const b of bag) {
    const it = b ? itemOf(b.id) : null;
    const p = it?.tool && !it.tool.does ? it.tool[kind] : undefined;
    if (p === undefined || p < need) continue;
    if (!best || p > best.tool![kind]! || (p === best.tool![kind] && it!.tool!.speed > best.tool!.speed)) best = it;
  }
  return best;
}
