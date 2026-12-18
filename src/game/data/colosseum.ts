/**
 * The Ossuary Colosseum (T-146): twenty-five bouts in five rings, each harder than the last, every boss of the game,
 * four vermin nobody has met, and King Aldric at the height of his power (T-151). Deep-frozen; no browser globals.
 *
 * `vigor` is a champion's staying power in points of damage, whatever its own health: a beginner's swing is 1, and the
 * cards (data/boons.ts, T-148) are expected to have made it six or eight by the end. A point counts for health / vigor. So each
 * keeps its own turns and rages, and the ladder alone says how long it stands. `blow` is the least and the most a touch
 * of it costs (hearts), `share` how much of its health it fights with before it ends things itself (Aldric), and `pit` how much the crowd and the sand throw in (data/vermin.ts PIT).
 *
 * The ladder climbs bout by bout, not ring by ring (T-153). `vigor` asks for about 14 s of blows at the first bout and
 * 1.5 s more at each one after, against the damage a hand of cards has by then (Aldric: 65 s). No bout raises two of
 * `pit`, the least a touch costs and the most it costs at once, and a graze costs one heart until the last ring.
 * `wrathOf()` is how hard a champion presses with its arts (data/arts.ts `pressOf`): 1 at the first bout, 5 at the last.
 * `death` is the champion's own line under YOU DIED when you fall in its bout (T-152).
 */
import { deepFreeze } from './freeze.ts';

export interface Bout { kind: string; name: string; vigor: number; pit: number; blow: readonly [least: number, most: number]; share?: number; death: string }
export interface Ring { name: string; word: string; bouts: readonly Bout[] }

export const RINGS: readonly Ring[] = deepFreeze([
  { name: 'The Outer Ring', word: 'They want to see if you can stand', bouts: [
    { kind: 'ghoul-warden', name: 'The Cellar Ghoul', vigor: 21, pit: 0, blow: [1,1], death: 'You were held fast and kept for winter by the Cellar Ghoul.' },
    { kind: 'hart', name: 'The Hollow Hart', vigor: 38, pit: 0, blow: [1,1], death: 'You were trampled by the herd that died with the Hollow Hart.' },
    { kind: 'stalker-warden', name: 'The Knife Behind You', vigor: 57, pit: 0, blow: [1,2], death: 'You never saw the Knife Behind You.' },
    { kind: 'lantern-warden', name: 'The Ninth King’s Lantern', vigor: 79, pit: 0, blow: [1,2], death: 'You found no gap in the vigil of the Ninth King’s Lantern.' },
    { kind: 'moorking', name: 'The Moor King', vigor: 104, pit: 0, blow: [1,2], death: 'You were crowned with grave lights by the Moor King.' },
  ] },
  { name: 'The Bone Ring', word: 'Now they know your name', bouts: [
    { kind: 'flayer-warden', name: 'The Headsman', vigor: 132, pit: 1, blow: [1,2], death: 'The Headsman’s cleaver came back. You did not.' },
    { kind: 'rime', name: 'The Widow of Rime', vigor: 162, pit: 1, blow: [1,2], death: 'You were frozen stiff by the Widow of Rime.' },
    { kind: 'guardian', name: 'The Forgotten Guardian', vigor: 195, pit: 1, blow: [1,2], death: 'You were put to the sword by the Forgotten Guardian.' },
    { kind: 'colossus', name: 'The Bone Colossus', vigor: 231, pit: 2, blow: [1,2], death: 'You were crushed in the Bone Colossus’s ribs.' },
    { kind: 'maw', name: 'The Briar Maw', vigor: 269, pit: 2, blow: [1,2], death: 'You were eaten by the Briar Maw. Its tongue fetched you.' },
  ] },
  { name: 'The Drowned Ring', word: 'The sand is wet here', bouts: [
    { kind: 'wyrm', name: 'The Cinder Wyrm', vigor: 311, pit: 2, blow: [1,2], death: 'You were taken from below by the Cinder Wyrm. The ash cracked first.' },
    { kind: 'maera', name: 'Maera, Last Cantor', vigor: 355, pit: 3, blow: [1,2], death: 'You were rung home by Maera. The drowned made room.' },
    { kind: 'seraph', name: 'The Eyeless Sun', vigor: 401, pit: 3, blow: [1,2], death: 'You looked at the Eyeless Sun. It looked back.' },
    { kind: 'bride', name: 'The Drowned Bride', vigor: 451, pit: 3, blow: [1,3], death: 'You caught the Drowned Bride’s bouquet. You were next.' },
    { kind: 'gallows', name: 'The Gallows King', vigor: 503, pit: 3, blow: [1,3], death: 'You were hanged by the Gallows King. The crowd went quiet.' },
  ] },
  { name: 'The Crowned Ring', word: 'Kneel, or be something to kneel to', bouts: [
    { kind: 'sorenna', name: 'Sorenna, Keeper of the Sky', vigor: 558, pit: 4, blow: [1,3], death: 'You were cut down by Sorenna’s crescent. Her eyes never opened.' },
    { kind: 'choir', name: 'The Choir of Glass', vigor: 616, pit: 4, blow: [1,3], death: 'You were sung to death by the Choir of Glass. The hymn goes on.' },
    { kind: 'marrow', name: 'The Marrow Queen', vigor: 677, pit: 4, blow: [1,3], death: 'You were fed to the orchard by the Marrow Queen.' },
    { kind: 'god', name: 'The Devoured God', vigor: 740, pit: 5, blow: [1,3], death: 'You were swallowed by the Devoured God, like the sun before you.' },
    { kind: 'cricket', name: 'The Screaming Cricket', vigor: 806, pit: 5, blow: [1,3], death: 'You were stamped flat by the Screaming Cricket.' },
  ] },
  { name: 'The Pit', word: 'Nobody sits this low by choice', bouts: [
    { kind: 'spider', name: 'The Widow of Hooks', vigor: 875, pit: 5, blow: [2,3], death: 'You were reeled in by the Widow of Hooks. She wears your face now.' },
    { kind: 'maggot', name: 'The Maggot Bishop', vigor: 947, pit: 5, blow: [2,3], death: 'You joined the Maggot Bishop’s congregation.' },
    { kind: 'fly', name: 'The Lord of Flies', vigor: 1021, pit: 6, blow: [2,3], death: 'You were softened by the Lord of Flies. Then he drank.' },
    { kind: 'centipede', name: 'The Thousand-Legged King', vigor: 1098, pit: 6, blow: [2,4], death: 'You were run down by the Thousand-Legged King.' },
    { kind: 'aldric', name: 'King Aldric', vigor: 1532, pit: 6, blow: [2,4], share: 0.8, death: 'King Aldric told you to kneel. You knelt.' },
  ] },
]) as unknown as readonly Ring[];
export const BOUTS: readonly (Bout & { ring: number })[] = deepFreeze(RINGS.flatMap((r, ring) => r.bouts.map((b) => ({ ...b, ring })))) as readonly (Bout & { ring: number })[];

export const COLOSSEUM = deepFreeze({
  /** The area: its size and floor (tiles), and the ring between its walls (columns, inclusive). */
  cols: 44,
  rows: 20,
  floor: 18,
  ring: [4, 39],
  /**
   * The ledges (T-153): [row, first column, last column], one-way, so you jump up through them and Down + Jump drops
   * you off. A jump clears two tiles: the low pair is one jump from the sand, the high pair one jump from the low.
   * The gates, the gong and the middle stay clear.
   */
  ledges: [[16, 10, 13], [16, 30, 33], [14, 15, 17], [14, 26, 28]],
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
  /**
   * The death screen (T-152), in seconds from when nobody of yours stands any more: how long it holds before you rise
   * at the gate, and how soon Jump or Interact may cut it short (the keys of the fight must not skip it unread).
   */
  fallen: { hold: 5, early: 1.2 },
});

/** Save flags: a bout won, and the whole of it. */
export const COL_FLAGS = deepFreeze({ bout: 'colosseum.bout.', won: 'colosseum.won' });
export const soulsFor = (bout: number, before: boolean): number => Math.round((COLOSSEUM.souls.base + COLOSSEUM.souls.step * bout) * (before ? COLOSSEUM.souls.again : 1));
/** What a touch costs in this bout, whatever the champion's own says. */
export function blow(bout: number, damage: number): number {
  const [least, most] = (BOUTS[bout] ?? BOUTS[0]!).blow;
  return Math.max(least, Math.min(most, damage));
}

/** How hard the champion of this bout presses with its arts: 1 at the first, 5 at the last, a sixth more at each (data/arts.ts `pressOf`). */
export const wrathOf = (bout: number): number => 1 + Math.max(0, Math.min(BOUTS.length - 1, bout)) / 6;
