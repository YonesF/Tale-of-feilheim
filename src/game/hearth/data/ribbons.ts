/** Ribbons (T-176): whatever pulls one moves everything the same ribbon is tied to, however far off it stands. */
import type { Obj } from './objects.ts';
import { still } from './still.ts';
export interface Ribbon { readonly id: string; readonly name: string; readonly ink: string }
export const RIBBONS = still<Ribbon[]>([
  { id: 'red', name: 'Red', ink: '#d8404a' }, { id: 'gold', name: 'Gold', ink: '#f2c14a' }, { id: 'green', name: 'Green', ink: '#6ab84a' },
  { id: 'blue', name: 'Blue', ink: '#4a90d8' }, { id: 'violet', name: 'Violet', ink: '#9a6ad8' }, { id: 'white', name: 'White', ink: '#efe6d6' },
]);
export const ribbonInk = (id: unknown): string => RIBBONS.find((r) => r.id === id)?.ink ?? '#b9a88a';
/** What pulls, and what lets itself be pulled. */
export const pulls = (o: Obj): boolean => o.tags.includes('pulls');
export const answers = (o: Obj): boolean => o.id === 'portcullis' || o.id === 'hatch' || o.id === 'lift-wheel' || o.id === 'alarm-bell' || lampish(o) || (!!o.machine && o.machine.turn < 0) || o.tags.includes('music');
/** Anything that burns and can be put out. */
export const lampish = (o: Obj): boolean => o.cat === 'light' || o.id === 'watch-lamp';
/** What it does while the ribbon is pulled, and what if it is tied the other way round. */
export function answerSays(o: Obj, other: boolean): string {
  const [a, b] = o.id === 'portcullis' ? ['raised', 'lowered'] : o.id === 'hatch' ? ['open', 'shut'] : o.id === 'lift-wheel' ? ['down', 'up'] : o.id === 'alarm-bell' || o.tags.includes('music') ? ['sounding', 'silent'] : lampish(o) ? ['lit', 'dark'] : ['working', 'at rest'];
  return other ? `While the ribbon is pulled it is ${b}; otherwise ${a}.` : `While the ribbon is pulled it is ${a}; otherwise ${b}.`;
}
export const LIFT = still({ deep: 110, speed: 118, gain: 260, snap: 9 });
export const ROPE = still({ far: 64, high: 34, speed: 270, gain: 210, sag: 0.055 });
