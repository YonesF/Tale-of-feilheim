/** Who comes to an empty coop overnight, and what stands in the nest by morning (T-176). */
import { HERD, KIN, NAMES } from '../data/herd.ts';
import { itemOf } from '../data/items.ts';
import { objOf } from '../data/objects.ts';
import { roll, tally, type Kept, type Realm, type Tame } from '../state.ts';
import type { Placed, World } from '../world.ts';
import { count, take } from './bag.ts';

/** What a cat thinks one could use. */
export const GIFTS: readonly string[] = ['silver-spoon', 'toy-soldier', 'button-tin', 'dried-posy', 'copper-raw', 'dawn-plume', 'crow-feather', 'cut-amethyst'];
export const TAME = Object.keys(KIN) as Tame[];
export function dawnHerd(w: World, s: Realm, lit: (t: Placed) => boolean, put: (id: string, n: number) => number, say: (icon: string, text: string) => void): void {
  const houses = [...w.things.values()].filter((t) => lit(t) && TAME.some((k) => KIN[k].house === t.k));
  const room = (t: Placed, k: Tame) => KIN[k].room - s.herd.filter((q) => q.home === t.id).length;
  // Whoever lost their house takes another, if there is one.
  for (const q of s.herd) if (!w.things.has(q.home)) q.home = houses.find((t) => t.k === KIN[q.k].house && room(t, q.k) > 0)?.id ?? 0;
  const stores = [...w.things.values()].filter((t) => t.bag && lit(t) && objOf(t.k).tags.includes('store'));
  for (const k of TAME) {
    if (s.herd.length >= HERD.most) break;
    const house = houses.find((t) => t.k === KIN[k].house && room(t, k) > 0);
    if (!house) continue;
    const food = KIN[k].likes.find((id) => stores.some((t) => count(t.bag!, id) > 0));
    if (!food) { if (!s.herd.some((q) => q.home === house.id)) say(house.k, `The ${objOf(house.k).name.toLowerCase()} is empty. ${itemOf(KIN[k].likes[0]!).name} in a chest would bring somebody.`); continue; }
    take(stores.find((t) => count(t.bag!, food) > 0)!.bag!, food, 1);
    const names = NAMES[k].filter((n) => !s.herd.some((q) => q.name === n));
    const name = names[Math.floor(roll(s) * names.length)] ?? KIN[k].name;
    s.herd.push({ k, name, home: house.id, fond: 0, pet: 0, stay: true });
    tally(s, `came:${k}`);
    say(house.k, `A ${KIN[k].name} ${KIN[k].came}. It answers to ${name}.`);
  }
  const got: Record<string, number> = {};
  for (const [i, q] of s.herd.entries()) {
    const kin = KIN[q.k];
    if (!w.things.has(q.home)) continue;
    if (kin.gives && (s.day + i) % kin.every === 0) got[kin.gives] = (got[kin.gives] ?? 0) + 1 + (roll(s) < q.fond / (HERD.fond * 1.4) ? 1 : 0);
    if (q.k === 'cat' && (s.day + i) % kin.every === 0 && roll(s) < 0.4 + q.fond / 20) {
      const id = GIFTS;
      const gift = id[Math.floor(roll(s) * id.length)]!;
      if (put(gift, 1)) say(gift, `${q.name} has left something on the step, and is not going to discuss it.`);
    }
  }
  for (const [id, n] of Object.entries(got)) if (put(id, n)) say(id, id === 'egg' ? `${n === 1 ? 'One egg' : `${n} eggs`} in the straw.` : `${n} fleece${n > 1 ? 's' : ''} from the manger.`);
}
/** How much one is worth to have about: comfort for the fields and rooms near its house. */
export const fondOf = (list: readonly Kept[], k: Tame): number => list.reduce((a, q) => a + (q.k === k ? 1 + q.fond / 10 : 0), 0);
