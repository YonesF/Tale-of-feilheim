/**
 * The Ossuary Colosseum (T-146): twenty-five bouts in five rings, each harder than the last, every boss of the game,
 * four vermin nobody has met, and King Aldric at the height of his power (T-151). Deep-frozen; no browser globals.
 *
 * `vigor` is a champion's staying power in points of damage, whatever its own health: a beginner's swing is 1, and the
 * cards (data/boons.ts, T-148) are expected to have made it six or eight by the end. A point counts for health / vigor. So each
 * keeps its own turns and rages, and the ladder alone says how long it stands. `blow` is the least and the most a touch
 * of it costs (hearts), `share` how much of its health it fights with before it ends things itself (Aldric), and `pit` how much the crowd and the sand throw in (data/vermin.ts PIT).
 */
import { deepFreeze } from './freeze.ts';

export interface Bout { kind: string; name: string; vigor: number; pit: number; share?: number }
export interface Ring { name: string; word: string; blow: readonly [least: number, most: number]; bouts: readonly Bout[] }

export const RINGS: readonly Ring[] = deepFreeze([
  { name: 'The Outer Ring', word: 'They want to see if you can stand', blow: [1, 1], bouts: [
    { kind: 'ghoul-warden', name: 'The Cellar Ghoul', vigor: 18, pit: 0 },
    { kind: 'hart', name: 'The Hollow Hart', vigor: 26, pit: 0 },
    { kind: 'stalker-warden', name: 'The Knife Behind You', vigor: 35, pit: 0 },
    { kind: 'lantern-warden', name: 'The Ninth King’s Lantern', vigor: 45, pit: 0 },
    { kind: 'moorking', name: 'The Moor King', vigor: 56, pit: 0 },
  ] },
  { name: 'The Bone Ring', word: 'Now they know your name', blow: [1, 2], bouts: [
    { kind: 'flayer-warden', name: 'The Headsman', vigor: 68, pit: 1 },
    { kind: 'rime', name: 'The Widow of Rime', vigor: 82, pit: 1 },
    { kind: 'guardian', name: 'The Forgotten Guardian', vigor: 97, pit: 1 },
    { kind: 'colossus', name: 'The Bone Colossus', vigor: 113, pit: 1 },
    { kind: 'maw', name: 'The Briar Maw', vigor: 130, pit: 1 },
  ] },
  { name: 'The Drowned Ring', word: 'The sand is wet here', blow: [2, 3], bouts: [
    { kind: 'wyrm', name: 'The Cinder Wyrm', vigor: 150, pit: 2 },
    { kind: 'maera', name: 'Maera, Last Cantor', vigor: 172, pit: 2 },
    { kind: 'seraph', name: 'The Eyeless Sun', vigor: 195, pit: 2 },
    { kind: 'bride', name: 'The Drowned Bride', vigor: 219, pit: 3 },
    { kind: 'gallows', name: 'The Gallows King', vigor: 245, pit: 3 },
  ] },
  { name: 'The Crowned Ring', word: 'Kneel, or be something to kneel to', blow: [2, 3], bouts: [
    { kind: 'sorenna', name: 'Sorenna, Keeper of the Sky', vigor: 272, pit: 3 },
    { kind: 'choir', name: 'The Choir of Glass', vigor: 300, pit: 3 },
    { kind: 'marrow', name: 'The Marrow Queen', vigor: 330, pit: 4 },
    { kind: 'god', name: 'The Devoured God', vigor: 362, pit: 4 },
    { kind: 'cricket', name: 'The Screaming Cricket', vigor: 395, pit: 4 },
  ] },
  { name: 'The Pit', word: 'Nobody sits this low by choice', blow: [3, 4], bouts: [
    { kind: 'spider', name: 'The Widow of Hooks', vigor: 430, pit: 4 },
    { kind: 'maggot', name: 'The Maggot Bishop', vigor: 470, pit: 5 },
    { kind: 'fly', name: 'The Lord of Flies', vigor: 520, pit: 5 },
    { kind: 'centipede', name: 'The Thousand-Legged King', vigor: 620, pit: 6 },
    { kind: 'aldric', name: 'King Aldric', vigor: 900, pit: 6, share: 0.8 },
  ] },
]) as unknown as readonly Ring[];
export const BOUTS: readonly (Bout & { ring: number })[] = deepFreeze(RINGS.flatMap((r, ring) => r.bouts.map((b) => ({ ...b, ring }))));

export const COLOSSEUM = deepFreeze({
  /** The area: its size and floor (tiles), and the ring between its walls (columns, inclusive). */
  cols: 44,
  rows: 20,
  floor: 18,
  ring: [4, 39],
  /** Where the fighters stand as a bout begins (columns). */
  you: 13,
  them: 29,
  gate: 6,
  gong: 22,
  /** Seconds: the name on the sand before the fight, the crowd's after it, and the pause the first bell takes. */
  intro: 1.9,
  after: 3,
  /** Souls for a bout: base + step × its number from 0; a bout won before pays the share. */
  souls: { base: 12, step: 5, again: 0.35 },
  /** For the last king's first fall. */
  crown: 1200,
  /** Each player beyond the first: this much deeper the pit (bosses also stand longer, net/together.ts). */
  pitPerPlayer: 1,
});

/** Save flags: a bout won, and the whole of it. */
export const COL_FLAGS = deepFreeze({ bout: 'colosseum.bout.', won: 'colosseum.won' });
export const soulsFor = (bout: number, before: boolean): number => Math.round((COLOSSEUM.souls.base + COLOSSEUM.souls.step * bout) * (before ? COLOSSEUM.souls.again : 1));
/** What a touch costs in this bout, whatever the champion's own says. */
export function blow(bout: number, damage: number): number {
  const [least, most] = RINGS[BOUTS[bout]?.ring ?? 0]!.blow;
  return Math.max(least, Math.min(most, damage));
}
