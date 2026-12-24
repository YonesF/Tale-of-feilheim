/**
 * What a room can be (T-176). A closed room with a back wall, a door and a light is read by what stands in it: the kind
 * whose needs it meets best is what it is. Each kind gives the whole homestead a power, in three strengths by comfort.
 */
import { still } from './still.ts';
export interface RoomKind {
  readonly id: string;
  readonly name: string;
  /** Tags or ids of things, and how many of each. */
  readonly needs: ReadonlyArray<readonly [string, number]>;
  readonly power: string;
  /** The three strengths of its power. */
  readonly by: readonly [number, number, number];
  readonly says: string;
}
/** Comfort at which a room becomes good, and fine. */
export const GRADES = still([0, 6, 14]);
export const GRADE_NAMES = still(['plain', 'good', 'fine']);
const k = (id: string, name: string, needs: ReadonlyArray<readonly [string, number]>, power: string, by: readonly [number, number, number], says: string): RoomKind => ({ id, name, needs, power, by, says });
export const ROOMS: readonly RoomKind[] = still([
  k('kitchen', 'Kitchen', [['cookfire', 1], ['table', 1], ['kitchen', 2]], 'meals', [0.25, 0.5, 0.8], 'Meals last {%} longer.'),
  k('smithy', 'Smithy', [['furnace', 1], ['forge', 1]], 'forge', [0.12, 0.22, 0.34], 'One bar in {1/n} costs you nothing.'),
  k('workshop', 'Workshop', [['workbench', 1], ['store', 2]], 'carpentry', [0.25, 0.5, 1], 'Building stuff comes out {%} more at a time.'),
  k('library', 'Library', [['books', 3], ['seat', 1]], 'lore', [0.1, 0.2, 0.35], 'Your ember is {%} larger, and keepsakes tell whose they were.'),
  k('shop', 'Shop', [['counter', 1], ['shelf', 2]], 'price', [0.05, 0.1, 0.16], 'Everything sells for {%} more.'),
  k('stillroom', 'Stillroom', [['alembic', 1], ['store', 1], ['brew', 2]], 'draughts', [0.25, 0.45, 0.7], 'Draughts come out double {%} of the time.'),
  k('weaving', 'Weaving room', [['loom', 1], ['cloth', 1], ['seat', 1]], 'cloth', [0.25, 0.5, 0.8], 'The loom gives {%} more.'),
  k('atelier', 'Atelier', [['jeweller', 1], ['fine', 2]], 'gems', [0.12, 0.25, 0.4], '{%} of stones cut come out as two.'),
  k('engine', 'Engine room', [['engine', 3]], 'turn', [0.15, 0.3, 0.5], 'Everything that turns makes {%} more turns.'),
  k('glasshouse', 'Glasshouse', [['soil', 3]], 'garden', [0.35, 0.7, 1.2], 'Its planters grow {%} faster, whatever the weather.'),
  k('storehouse', 'Storehouse', [['store', 5]], 'stores', [1, 1, 1], 'What lies in any chest in the light is at hand, wherever you stand in it.'),
  k('hall', 'Hall', [['table', 2], ['seat', 4], ['light', 2]], 'guests', [2, 4, 6], '{n} more guests come each night.'),
  k('bath', 'Bathhouse', [['bath', 2]], 'rest', [1, 2, 3], 'After sleep you have {n} hearts more until dusk.'),
  k('memorial', 'Room of memory', [['memory', 1], ['light', 2], ['dead', 1]], 'splinters', [1, 2, 3], '{n} memory splinters gather here every dawn.'),
  k('gallery', 'Gallery', [['fine', 5]], 'curios', [0.2, 0.4, 0.7], 'Curios sell for {%} more.'),
  k('observatory', 'Observatory', [['telescope', 1], ['books', 1]], 'sky', [1, 2, 3], 'Stars fall {n} times as often, and you see where.'),
  k('music', 'Music room', [['music', 1], ['seat', 2]], 'song', [0.12, 0.2, 0.3], 'The Forgetting bites {%} less.'),
  k('guardroom', 'Guardroom', [['guard', 3]], 'watch', [0.15, 0.3, 0.45], 'The Blank Tide comes {%} weaker.'),
  k('bedroom', 'Bedroom', [['bed', 1]], 'home', [1, 2, 3], 'Somebody can live here.'),
]);
export const roomKind = (id: string): RoomKind => ROOMS.find((r) => r.id === id)!;
export function roomSays(r: RoomKind, grade: number): string {
  const n = r.by[grade] ?? r.by[0];
  return r.says.replace('{%}', `${Math.round(n * 100)}%`).replace('{1/n}', String(Math.round(1 / n))).replace('{n}', String(n));
}
