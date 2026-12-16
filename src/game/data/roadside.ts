/**
 * What breaks up the East Road (T-142): ruins to climb, ordeals to accept, and the doors down to the delves.
 * Pieces use the legend of world/stamps.ts; `ground` is the row that lies level with the road. `back` lists
 * the parts with old masonry behind them (columns and rows of the piece, inclusive). Deep-frozen.
 */
import { deepFreeze } from './freeze.ts';

export const RUINS = deepFreeze({
  /** A watchtower the road runs through. Its chest is on the roof, up five floors. */
  tower: { ground: 13, back: [[0,1,12,12]], rows: [
    'B.....c.....B',
    'BBBBB===BBBBB',
    'B...........B',
    'B...====....B',
    'B...........B',
    'B.======....B',
    'B.T.......T.B',
    'B.....=====.B',
    'B...........B',
    'B..=====....B',
    'B...........B',
    '.......====..',
    '......F......',
  ] },
  /** A bridge fallen into its ravine: slabs that crumble, and a broken upper span with the toll-keeper's chest. */
  bridge: { ground: 7, back: [[3,7,31,11]], rows: [
    '...............c...................',
    '..............=====................',
    '...................................',
    '..........===.......===............',
    '...................................',
    '......===...............===........',
    '...................................',
    'BBB.CC..BB..CC..BB..CC..BB..CC..BBB',
    'BBB.....BB......BB......BB......BBB',
    'BBB.....BB......BB......BB......BBB',
    'BBB.....BB......BB......BB......BBB',
    'BBB^^^^^BB^^^^^^BB^^^^^^BB^^^^^^BBB',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  ] },
  /** A covered way that still executes trespassers. Run it, or climb over it for the chest on its roof. */
  gauntlet: { ground: 7, back: [[2,2,27,6]], rows: [
    '..................c...........',
    '..BBBBBBBBBBBBBBBBBBBBBBBBBB..',
    '..B...A......A.......A.....B..',
    '==B........................B..',
    '..............................',
    '==............................',
    '.........tt.....tt......f.....',
  ] },
  /** A walled keep with its garrison still inside. */
  keep: { ground: 10, back: [[0,2,3,9],[32,2,35,9]], rows: [
    '....................................',
    '.c................................u.',
    'BBBB............................BBBB',
    'B..B............................B..B',
    'BBBB===......................===BBBB',
    'BBBB............................BBBB',
    'BBBB....===..............===....BBBB',
    'BBBB.....T................T.....BBBB',
    '....===......................===....',
    '............f.....F......f..........',
  ] },
  /** A stepped tomb. The way over it is plain; the way into it is behind stone that is not there. */
  tomb: { ground: 10, back: [[4,5,20,7]], rows: [
    '................f................',
    '............BBBBBBBBB............',
    '............BBBBBBBBB............',
    '........BBBBBBBBBBBBBBBBB........',
    '........BBBBBBBBBBBBBBBBB........',
    '....BBBBBBB...T.....BBBBBBBBB....',
    '..==II..............BBBBBBBBB==..',
    '....II..........c...BBBBBBBBB....',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  ] },
  /** A well shaft with planks laid over it. The gap in the planks is the way down, and the ledges the way back. */
  shaft: { ground: 1, back: [[6,2,17,12]], rows: [
    '........................',
    'BBBBBB====...=====BBBBBB',
    'BBBBBB............BBBBBB',
    'BBBBBB.......=====BBBBBB',
    'BBBBBB.T..........BBBBBB',
    'BBBBBB..=====.....BBBBBB',
    'BBBBBB............BBBBBB',
    'BBBBBB.......=====BBBBBB',
    'BBBBBB............BBBBBB',
    'BBBBBB..=====.....BBBBBB',
    'BBBBBB.T........T.BBBBBB',
    'BBBBBB.......=====BBBBBB',
    'BBBBBBuc....F.....BBBBBB',
    'BBBBBBBBBBBBBBBBBBBBBBBB',
  ] },
  /** A hall whose floor fell in. Blades still swing where its lamps hung. */
  hanging: { ground: 8, back: [[3,8,33,12]], rows: [
    '......BBB.............BBBB...BBB......',
    '.......A...........c...A......A.......',
    '..................===.................',
    '......................................',
    '.............===......................',
    '......................................',
    '.................===..................',
    '......................................',
    'BBB...===...CC...===...CC...===...CBBB',
    'BBB...............................BBBB',
    'BBB...............................BBBB',
    'BBB...............................BBBB',
    'BBB^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^BBBB',
    'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  ] },
  /** A toll wall: over it, floor by floor, under the eyes of what keeps it. */
  wall: { ground: 8, back: [[11,4,12,5]], rows: [
    '...........c..............',
    '........BBBBBBBB..........',
    '........BBBBBBBB..........',
    '.....===BBBBBBBB===.......',
    '........BBB..BBB..........',
    '...===..BBB..BBB..===.....',
    '........BBBBBBBB..........',
    '.f..===.BBBBBBBB.===...F..',
  ] },
  /** Where a cursed stone stands: open ground, and a low plinth. */
  ring: { ground: 2, rows: [
    '.................S..................',
    '...............BBBBB................',
  ] },
  /** Room for the mouth of a delve, and for the door it comes out of. */
  mouth: { ground: 5, rows: ['...........', '...........', '...........', '...........', '.....D.....'] },
  exit: { ground: 5, rows: ['...........', '...........', '...........', '...........', '.....X.....'] },
} as const);
export type Ruin = keyof typeof RUINS;

/**
 * What stands in each land, in order from west to east. `mouth` and `exit` are a delve's two doors, so what lies
 * between them is what the delve lets you skip.
 */
export const ROADSIDE: Readonly<Record<string, readonly Ruin[]>> = deepFreeze({
  r: ['tower', 'bridge', 'ring'],
  f: ['tomb', 'mouth', 'gauntlet', 'ring'],
  s: ['wall', 'exit', 'tower', 'shaft'],
  m: ['bridge', 'mouth', 'keep', 'ring', 'tomb'],
  b: ['shaft', 'exit', 'hanging', 'wall', 'ring'],
  c: ['gauntlet', 'mouth', 'bridge', 'keep', 'ring'],
  t: ['exit', 'tower', 'hanging', 'ring', 'shaft'],
  h: ['keep', 'mouth', 'wall', 'ring', 'tower'],
  d: ['exit', 'bridge', 'ring', 'tomb'],
  g: ['gauntlet', 'mouth', 'ring', 'tower'],
  n: ['hanging', 'exit', 'ring', 'shaft'],
  a: ['wall', 'mouth', 'ring', 'keep'],
  e: ['bridge', 'exit', 'ring', 'hanging', 'tower'],
});

/** What the road pays, by how far out it is (souls): `at` times the land's number, west to east from 0. */
export const ROAD_PAY = deepFreeze({
  chest: { base: 25, step: 7 },
  ordeal: { base: 70, step: 20, again: 12 },
});
export const payAt = (p: { base: number; step: number }, land: number): number => p.base + p.step * land;

/** The ordeals of the cursed stones: `waves` per land, each a list of light (f) and heavy (F) foes. */
export const ORDEAL = deepFreeze({
  flag: 'road.ordeal.',
  /** Seconds from the touch, or from the last death, to the next wave. */
  pause: 1.1,
  /** Further than this from the stone and the ordeal is given up (px). */
  leave: 300,
  /** No foe rises closer to the wanderer than this (px). */
  clear: 70,
  /** Half the width foes rise over (px). */
  spread: 210,
  waves: [
    ['ff', 'fF'],
    ['ff', 'fF', 'fff'],
    ['fF', 'fff', 'FF'],
    ['fff', 'FFf', 'fFfF'],
  ],
});
export const wavesAt = (land: number): readonly string[] => ORDEAL.waves[Math.min(ORDEAL.waves.length - 1, Math.floor(land / 3))]!;

/** Who holds the ruins and answers the cursed stones of each land: light foes by turns, and the heavy one. */
export const GARRISON: Readonly<Record<string, { light: readonly string[]; heavy: string }>> = deepFreeze({
  r: { light: ['hound', 'ghoul'], heavy: 'wight' },
  f: { light: ['ghoul', 'hound'], heavy: 'beetle' },
  s: { light: ['hound', 'wight'], heavy: 'rustknight' },
  m: { light: ['ghoul', 'wight'], heavy: 'lantern' },
  b: { light: ['beetle', 'bloat'], heavy: 'rustknight' },
  c: { light: ['bloat', 'imp'], heavy: 'lantern' },
  t: { light: ['stalker', 'ghoul'], heavy: 'lantern' },
  h: { light: ['wight', 'stalker'], heavy: 'flayer' },
  d: { light: ['ghoul', 'bloat'], heavy: 'lantern' },
  g: { light: ['stalker', 'ghoul'], heavy: 'flayer' },
  n: { light: ['lantern', 'stalker'], heavy: 'rustknight' },
  a: { light: ['bloat', 'ghoul'], heavy: 'flayer' },
  e: { light: ['stalker', 'lantern'], heavy: 'flayer' },
});
