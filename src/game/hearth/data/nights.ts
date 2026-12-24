/** Not every Tide is the same (T-176): what comes, how it comes, and what one hangs on the wall afterwards. */
import { still } from './still.ts';
export interface Night {
  readonly id: string;
  readonly name: string;
  readonly says: string;
  /** What the dawn before says of it. */
  readonly omen: string;
  readonly from: number;
  readonly mix: readonly string[];
  readonly many: number;
  readonly tough: number;
  /** The banner of whoever outlasted it. */
  readonly gives: string;
}
const n = (id: string, name: string, from: number, many: number, tough: number, mix: readonly string[], omen: string, says: string): Night => ({ id, name, from, many, tough, mix, omen, says, gives: `banner-${id}` });
export const NIGHTS = still<Night[]>([
  n('motes', 'The Night of Small Things', 10, 1.5, 0.62, ['smudge', 'smudge', 'kilntick', 'smudge'], 'Something has been at the edges of everything: the hem of the curtain, the corner of the map.', 'So many, and none of them larger than a hat.'),
  n('moths', 'The Moth Night', 10, 1.05, 0.95, ['palewing', 'palewing', 'snuffer', 'carrion'], 'There is dust on every lamp this morning. Wing dust.', 'They come for the lamps. They only want to hold them.'),
  n('march', 'The Slow March', 16, 0.72, 1.45, ['husk', 'rimewalker', 'husk', 'drownling'], 'The ground has been humming since before light. Left, right.', 'Nobody told them that the war was over, or which.'),
  n('kiln', 'The Kiln Walk', 22, 0.9, 1, ['cinderhound', 'kilntick', 'cinderhound', 'smudge'], 'It smells of hot iron, and the wind is from nowhere.', 'Every dog that was ever told to wait.'),
  n('eyes', 'The Night of Looking', 28, 0.66, 1.05, ['gazer', 'rimewalker', 'gazer', 'turnkey'], 'All the mirrors are a little warmer than the rooms they hang in.', 'It has forgotten your face, and has come for another look.'),
  n('nobody', 'The Empty Procession', 34, 0.7, 1.15, ['nobody', 'husk', 'nobody', 'snuffer'], 'There were footprints round the Hearth this morning. One set too few.', 'A great many people are not here tonight.'),
]);
export const nightOf = (id: string): Night | null => NIGHTS.find((q) => q.id === id) ?? null;
/** Which it is on a day: the first Tides are plain ones, and later about two in three have a face. */
export function nightFor(seed: number, day: number): Night | null {
  const list = NIGHTS.filter((q) => day >= q.from);
  if (!list.length) return null;
  let h = (Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(day, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) >>> 0;
  h ^= h >>> 13;
  const k = (h >>> 0) % (list.length + Math.ceil(list.length / 2));
  return list[k] ?? null;
}
