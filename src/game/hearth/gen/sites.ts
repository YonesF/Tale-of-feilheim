/**
 * What people left behind (T-176): small places drawn in letters and set into the land by gen/land.ts.
 *
 *   #  the masonry of the place      %  the same, fallen here and there    V  sealed masonry (gives once its door does)
 *   .  open, with a back wall        ,  open air                           (space) leave the land as it is
 *   =  walkway   H  ladder   W  window   ~  water   D  door   X  locked door (letter at its foot)
 *   C  chest   K  chest with a keepsake   U  urn   S  written stone   G  landing bell   Q  keeper's seal   M  cold camp
 *   L  lantern   T  torch   B  bookcase   b  bed   t  table   c  chair   R  crate   r  barrel   P  pillar   Y  statue
 *   o  marked lamp   m  the wall that remembers   n  what is written at the door   j  floor plate   J  the gate that listens
 *   u  banner   A  anvil   F  furnace   f  fence   g  wild wheat   s  shelf   k  candle on what is below   h  chandelier
 */
import type { VaultHow } from '../data/vaults.ts';
export interface SitePlan {
  readonly kind: string;
  /** Names it may bear; `@` is replaced by a name of the land's own. */
  readonly names: readonly string[];
  /** Lands or strata it belongs to; empty for any of its layer. */
  readonly in: readonly string[];
  readonly deep: boolean;
  /** How many a land or stratum gets. */
  readonly n: readonly [number, number];
  readonly locked?: boolean;
  readonly keeper?: boolean;
  /** It opens to whoever understands it (vaults.ts). */
  readonly puzzle?: VaultHow;
  /** Its own building stuff in place of the land's. */
  readonly made?: string;
  readonly rows: readonly string[];
}
const p = (kind: string, names: readonly string[], where: readonly string[], deep: boolean, n: readonly [number, number], rows: readonly string[], more: Partial<SitePlan> = {}): SitePlan => {
  const w = Math.max(...rows.map((r) => r.length));
  return Object.freeze({ kind, names, in: where, deep, n, rows: Object.freeze(rows.map((r) => r.padEnd(w))), ...more });
};
export const SITES: readonly SitePlan[] = Object.freeze([
  // ── Above ground; the last row lies in the ground ─────────────────────────
  p('cottage', ['@ cottage', 'The house at @', "@'s door"], [], false, [1, 1], [
    '   %%%%%%%%   ',
    '  %#......#%  ',
    ' %#...L....#% ',
    '  #........#  ',
    '  #.........  ',
    '  %.W....W..  ',
    '  %.........  ',
    '  D.bbb.tcK.  ',
    ' ############ ']),
  p('tower', ['@ watch', 'The tower at @'], [], false, [1, 1], [
    '  %..%..%  ',
    '  %#%%%#%  ',
    '   #...#   ',
    '   #.W.#   ',
    '   #K..#   ',
    '   #==H#   ',
    '   #..H#   ',
    '   #.WH#   ',
    '   #==H#   ',
    '   %..H    ',
    '   %.WH    ',
    '   %..H    ',
    '   D.UHU   ',
    ' ######### ']),
  p('chapel', ['@ chapel', "Saint @'s", 'The quiet house of @'], ['mead', 'frost', 'petal', 'ribs'], false, [0, 1], [
    '       %#%       ',
    '      %#.#%      ',
    '     %#...#%     ',
    '    %#..h..#%    ',
    '   %#.......#%   ',
    '   #...W.W...#   ',
    '   %.........#   ',
    '   ..P..u..P.#   ',
    '   D.P.cc..PS#   ',
    ' ############### ',
    '   ##.......##   ',
    '    #.U.K.U.#    ',
    '    #########    ']),
  p('farm', ['@ farm', "@'s field"], ['mead', 'petal', 'rust'], false, [1, 2], [
    '                 %%%%%% ',
    '                %#....#%',
    '                #..L...#',
    '                #......#',
    '                %......#',
    'f,ggggggggggg,f D.R.rC.#',
    '########################']),
  p('stones', ['The Standing @', '@ ring', 'The Listeners of @'], [], false, [0, 1], [
    '                 ',
    '  #     #     #  ',
    '  #     #     #  ',
    '  #   , #  ,  #  ',
    '  #  ,,,#,,,, #  ',
    '  #,,,S,#,,K,,#  ',
    ' ############### ']),
  p('wreck', ['The wreck of the @', 'The @, aground'], ['mire', 'cinder', 'glass'], false, [1, 1], [
    '           %          ',
    '       =   %   =      ',
    '           %          ',
    ' %     ====%====      ',
    ' ##        %       %# ',
    '  ##,,,,,,,%,,,,,,##  ',
    '  ###==%%%%%%%==####  ',
    '   ##..C....rR..K##   ',
    '    ##############    ',
    '      ##########      ']),
  p('barrow', ['@ barrow', 'The mound of @'], ['frost', 'ribs', 'rust', 'mire'], false, [1, 1], [
    '       #####       ',
    '    ####...####    ',
    '  ###.........###  ',
    ' ##...P..u..P...## ',
    '  D...P.S.K.P.UU#  ',
    '###################']),
  p('forge', ['The cold forge of @', '@ smithy'], ['cinder', 'glass', 'rust', 'frost'], false, [1, 1], [
    '  %%%%%%%%%%%%  ',
    ' %#..........#% ',
    '  #...L......#  ',
    '  #..........#  ',
    '  %..........#  ',
    '  D.FF.AA.R.C#  ',
    '################']),
  p('spire', ['The @ spire', 'The needle at @'], ['glass', 'frost', 'cinder'], false, [0, 1], [
    '     #     ',
    '     #     ',
    '    ###    ',
    '    #.#    ',
    '   ##.##   ',
    '   #...#   ',
    '   #.K.#   ',
    '   #==H#   ',
    '  ##..H##  ',
    '  #...H.#  ',
    '  #.B.H.#  ',
    '  #...H.   ',
    '  D.S.H.   ',
    '###########']),
  p('camp', ['A cold camp', "Somebody's last fire", 'The halt at @'], [], false, [2, 3], [
    '          ',
    '          ',
    '    ,,,   ',
    ' R,M,,,f, ',
    '##########']),
  // ── Below ─────────────────────────────────────────────────────────────────
  p('dig', ["@'s digging", 'The abandoned heading', 'Old workings'], ['rootway'], true, [7, 9], [
    '%%%%%%%%%%%%%',
    '%...........%',
    '....L....L...',
    '.............',
    '.R.M..rC...U.',
    '#############'], { made: 'timber' }),
  p('cellar', ['The cellar of @', 'A cold cellar'], ['rootway'], true, [4, 5], [
    'VVVVVVVVVVVV',
    'V..........V',
    'V...L......V',
    'V..........V',
    'X.rr.K.RRC.V',
    'VVVVVVVVVVVV'], { locked: true }),
  p('hall', ['The hall of @', 'The long hall'], ['cistern', 'quarter', 'lantern'], true, [4, 6], [
    ' ##################### ',
    '##...................##',
    '#.....u....h...u......#',
    '#...P.....P.P.....P...#',
    '#...P.....P.P.....P...#',
    '....P.U.tcP.PctC..P....',
    'D...P.....P.P.....P...D',
    '#######################']),
  p('pump', ['The pump room', 'The weir of @'], ['cistern'], true, [3, 4], [
    '################',
    '#..............#',
    '#....L....L....#',
    '...............#',
    'D.C.==.....==.U#',
    '####~~~~~~~~####',
    '####~~~~~~~~####',
    '####~~~K~~~~####',
    '################']),
  p('grate', ['The grated room', 'Behind the grate'], ['cistern'], true, [4, 5], [
    'VVVVVVVVVVVVV',
    'V...........V',
    'V.P..L..L.P.V',
    'V.P.......P.V',
    'X.P.K.S.C.P.V',
    'VVVVVVVVVVVVV'], { locked: true }),
  p('shrine', ['The shrine of @', 'The lamp that waits'], ['lantern', 'quiet'], true, [4, 5], [
    '    ###    ',
    '  ##...##  ',
    ' ##..h..## ',
    ' #.......# ',
    ' ..Y...Y.. ',
    ' D...K...D ',
    '###########']),
  p('lampvault', ['The sealed shrine', 'The keeper of lights'], ['lantern'], true, [4, 5], [
    'VVVVVVVVVVVV',
    'V..........V',
    'V.u..h...u.V',
    'V..........V',
    'X.C.Y..K.S.V',
    'VVVVVVVVVVVV'], { locked: true }),
  p('foundry', ['The foundry of @', 'The pouring floor'], ['kiln'], true, [4, 5], [
    '##################',
    '#................#',
    '#..L.....L.....L.#',
    '#................#',
    '..===......===....',
    'D.FF..AA.C...FF..D',
    '##################']),
  p('strongroom', ['The strongroom', "The paymaster's room"], ['kiln'], true, [4, 5], [
    'VVVVVVVVVVVV',
    'V..........V',
    'V..L....L..V',
    'V..........V',
    'X.C.R.K.C..V',
    'VVVVVVVVVVVV'], { locked: true }),
  p('house', ['A house on @ Street', "@'s rooms", 'Number eleven'], ['quarter'], true, [6, 8], [
    ' ############# ',
    '##...........##',
    '#.B..W..W..u..#',
    '#...........H.#',
    '#.bbb.tck.C.H.#',
    '#===========H=#',
    '#...........H.#',
    '....L.....L.H..',
    '............H..',
    'D.B.tcc.FF..H.D',
    '###############']),
  p('vault', ['The vault of @', 'The bank of forgotten things'], ['quarter'], true, [4, 5], [
    'VVVVVVVVVVVVVV',
    'V............V',
    'V.P..h....P..V',
    'V.P.......P..V',
    'X.P.C.K.C.P.SV',
    'VVVVVVVVVVVVVV'], { locked: true }),
  p('lamphall', ['The wall that remembers', 'The lamp hall of @'], ['cistern', 'lantern'], true, [2, 3], [
    'VVVVVVVVVVVVVVVVVVVVV',
    'V.............V.....V',
    'V....m........V.h...V',
    'V...................V',
    'V...................V',
    'D.n.o..o..o..oJ.C.K.V',
    'VVVVVVVVVVVVVVVVVVVVV'], { puzzle: 'order' }),
  p('neighbours', ['The house of good neighbours', 'Four in a row'], ['rootway', 'kiln'], true, [2, 3], [
    'VVVVVVVVVVVVVVVVVVVVV',
    'V.............V.....V',
    'V.u.........u.V.L...V',
    'V...................V',
    'V...................V',
    'D.n.o..o..o..oJ.K.C.V',
    'VVVVVVVVVVVVVVVVVVVVV'], { puzzle: 'lights' }),
  p('songroom', ['The room that hums', 'The practice room of @'], ['lantern', 'quarter', 'quiet'], true, [2, 2], [
    'VVVVVVVVVVVVVVVVVVVVV',
    'V.............V.....V',
    'V..u.......u..V.h...V',
    'V...................V',
    'V...................V',
    'D.n.o..o..o..oJ.C.K.V',
    'VVVVVVVVVVVVVVVVVVVVV'], { puzzle: 'song' }),
  p('weighhouse', ['The weighhouse', 'Three to a gate'], ['rootway', 'cistern', 'quarter'], true, [2, 2], [
    'VVVVVVVVVVVVVVVVVVVVV',
    'V..............V....V',
    'V...L......L...V.L..V',
    'V...................V',
    'V...................V',
    'D.njj.R.jj.R.jjJK.C.V',
    'VVVVVVVVVVVVVVVVVVVVV'], { puzzle: 'weigh' }),
  p('shygate', ['The shy gate', 'The house that sleeps by day'], ['mead', 'frost', 'petal', 'rust', 'ribs'], false, [0, 1], [
    '   %%%%%%%%%%  ',
    '  VVVVVVVVVVVV ',
    '  ...V.......V ',
    '  .......h...V ',
    '  ...........V ',
    '  .n.J..C.K..V ',
    ' VVVVVVVVVVVVVV'], { puzzle: 'moon' }),
  p('nave', ['The nave of nobody', 'A room with no name', 'The last library'], ['quiet'], true, [5, 6], [
    '  #############  ',
    ' ##...........## ',
    ' #..u.......u..# ',
    ' #.P.........P.# ',
    ' ..P.........P.. ',
    ' ..P.B.K.C.B.P.. ',
    ' D.P.........P.D ',
    '#################']),
]);
/** Where a stratum's keeper sleeps: one of these in each. */
export const ARENA: SitePlan = p('arena', ['@'], [], true, [1, 1], [
  '########################################',
  '#......................................#',
  '#..u.......u......h.......h......u...u.#',
  '#......................................#',
  '#......................................#',
  '#......................................#',
  '#.......=====................=====.....#',
  '#......................................#',
  '#......................................#',
  '#...====.........======..........====..#',
  '........................................',
  '........................................',
  'D....P.........P..Q.....P.........P....D',
  '########################################'], { keeper: true });
/** The landing room beside the Deep Well. */
export const LANDING: SitePlan = p('landing', ['@ landing'], [], true, [1, 1], [
  '##############',
  '#............#',
  '...L......L...',
  '..............',
  '..............',
  '....G...C.U..D',
  '##############']);

const HEADS = ['Hal', 'Esk', 'Wen', 'Ald', 'Mor', 'Fen', 'Bry', 'Tor', 'Sel', 'Osk', 'Hro', 'Lyn', 'Var', 'Ing', 'Thel', 'Rav', 'Eld', 'Sig', 'Orm', 'Yst'] as const;
const TAILS = ['den', 'mere', 'wick', 'stead', 'rey', 'holt', 'fell', 'gard', 'by', 'low', 'march', 'ness', 'ford', 'vale', 'sund', 'thorn'] as const;
export const nameFrom = (a: number, b: number): string => HEADS[a % HEADS.length]! + TAILS[b % TAILS.length]!;

/** What the written stones say. Each stone keeps the number of its line. */
export const LORE: readonly string[] = Object.freeze([
  'We were forty houses and a bridge. Whoever reads this: there was a bridge.',
  'It does not come like night. Night comes from somewhere.',
  'First the birds had no names. Then it was the lane. Then my sister asked me whose coat I was wearing.',
  'Keep a fire. It does not matter how small. It cannot forget what it can see.',
  'The well is older than the town. Nobody dug it. We only went on with it.',
  'Ring at every landing. Those above will know how far you got.',
  'I counted the lamps on the way down so that I could count them on the way up.',
  'The faceless are not wicked. They are looking for something, and you are holding it.',
  'He asked what the ladle was for. I showed him. He sat down on the step and laughed until he had a face.',
  'Do not sell a child’s things. Give them back. Somebody will come.',
  'There is a street down there with the lamps still lit. I waved, and they waved.',
  'The warden kept the last door for so long that he forgot which side he was on.',
  'What you burn, it learns. Burn something worth knowing.',
  'It has no name because it was the first one we forgot.',
  'If the land should ask you what it is called, do not hurry.',
  'We put the names of the dead on stones so that the stones would have to remember. Look at them now.',
  'The orchard has blossomed since spring. I no longer know which.',
  'My husband went to the third landing for silver. If you meet him, his name is Orrin and he is late.',
  'It rained for eleven years into the cisterns. We thought we would never be thirsty.',
  'The kilns were for bells. Every town had one from here. Ask yours.',
  'I have written down the recipe in three places, in case.',
  'Something very large lay down in the west, and we were too polite to ask.',
  'Do not look at the glass for long. It looks too, and it has had more practice.',
  'Here ends the road. Beyond is only where the road would have been.',
]);
