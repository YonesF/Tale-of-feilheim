/**
 * The delves of the East Road (T-142): six dungeons under it and three levels nobody speaks of.
 *
 * A delve is a run of handmade rooms, set end to end: each room says which of its rows is the floor on the way in and
 * on the way out, so the way climbs and sinks. Legend in world/stamps.ts. Its warden keeps the far door, which opens
 * further along the road than the one you came in by. Deep-frozen; no DOM.
 */
import { deepFreeze } from './freeze.ts';

interface Room { in: number; out: number; rows: readonly string[] }

const R = {
  entry: { in: 4, out: 4, rows: [
    '  .......   ',
    ' ...T..... .',
    ' ...........',
    ' ..D........',
    '            ',
  ] },
  hall: { in: 9, out: 9, rows: [
    '                            ',
    '   ......................   ',
    '  .....c..................  ',
    '  .T..===...........T.....  ',
    '  ........................  ',
    '  .......===..............  ',
    '............................',
    '....===........===..........',
    '......f.....u.....F...u.....',
    '                            ',
  ] },
  pits: { in: 6, out: 6, rows: [
    '   ............................   ',
    '  .....T.................T......  ',
    '  .............A................  ',
    '..................................',
    '..................................',
    '......................f...........',
    '#####...CC...#####...CC..#########',
    '#####........#####.......#########',
    '#####........#####.......#########',
    '#####^^^^^^^^#####^^^^^^^#########',
  ] },
  nave: { in: 8, out: 8, rows: [
    '  ..............................  ',
    '  .......A........A........A....  ',
    '  ..............................  ',
    '  ...T........T........T........  ',
    '  ..............................  ',
    '..................................',
    '..................................',
    '.......tt...f...tt.......tt...f...',
    '                                  ',
  ] },
  down: { in: 4, out: 16, rows: [
    ' ................  ',
    '.................  ',
    '...........T.....  ',
    '.................  ',
    '#####............  ',
    '#####............  ',
    '#####====........  ',
    '#####............  ',
    '#####....====....  ',
    '#####............  ',
    '#####====........  ',
    '#####......T.....  ',
    '#####....====....  ',
    '#####..............',
    '#####====..........',
    '#####.......f......',
    '                   ',
  ] },
  up: { in: 16, out: 4, rows: [
    '  ................ ',
    '  .................',
    '  .....T...........',
    '  .................',
    '  ............#####',
    '  ............#####',
    '  ........====#####',
    '  ............#####',
    '  ....====....#####',
    '  ............#####',
    '  ........CC..#####',
    '  .....T......#####',
    '  ....====....#####',
    '..............#####',
    '..........====#####',
    '......f.......#####',
    '                   ',
  ] },
  causeway: { in: 5, out: 5, rows: [
    '  ................................  ',
    '  .....T..........T..........T....  ',
    '....................................',
    '....................................',
    '....................................',
    '####..CC..CC..##..CC..CC..##..CC####',
    '####..........##..........##....####',
    '####..........##..........##....####',
    '####^^^^^^^^^^##^^^^^^^^^^##^^^^####',
  ] },
  split: { in: 11, out: 11, rows: [
    '                                    ',
    '   ..............................   ',
    '  ........f........c.............   ',
    '  .....=====================.....   ',
    '  ...............................   ',
    '  .==.........................==..  ',
    '  ................................  ',
    '  ....===..................===....  ',
    '....................................',
    '.===............................===.',
    '........F......tt.....tt.....f......',
    '                                    ',
  ] },
  hidden: { in: 11, out: 11, rows: [
    '                               ',
    '   ................            ',
    '  ..................           ',
    '  .....T............           ',
    '  ..................III......  ',
    '  ..................III....c.  ',
    '  ..................           ',
    '  .............====.           ',
    '...............................',
    '...........====................',
    '....F............u......f......',
    '                               ',
  ] },
  chamber: { in: 12, out: 12, rows: [
    '      ................................      ',
    '    ....................................    ',
    '   .....T.......................T........   ',
    '  ........................................  ',
    '  ........................................  ',
    '  ........................................  ',
    '  ........................................  ',
    '  ........................................  ',
    '  ........................................  ',
    '............................................',
    '.......====......................====.......',
    '...............................W............',
    '                                            ',
  ] },
  vault: { in: 5, out: 5, rows: [
    '   ...........  ',
    '  ....T...T.... ',
    '............... ',
    '............... ',
    '......c....X... ',
    '                ',
  ] },
} as const satisfies Record<string, Room>;
export const ROOMS: Readonly<Record<RoomName, Room>> = deepFreeze(R);
export type RoomName = keyof typeof R;

/** Who may stand in a delve: kinds of data/wretches.ts and the road's own. */
interface Delve {
  name: string;
  subtitle: string;
  /** One line on the door, and the wall-writing inside. */
  about: string;
  lore: readonly string[];
  /** The stone's tint, the far dark, and the light in it. */
  hue: string;
  deep: string;
  scene: 'barrow' | 'foundry' | 'roots' | 'glass' | 'stars' | 'teeth';
  dark: number;
  rooms: readonly RoomName[];
  light: readonly string[];
  heavy: string;
  warden: string;
  /** Souls in the vault, and in each chest on the way. */
  reward: number;
  chest: number;
  /** No door on the road says so: it is found. */
  secret?: boolean;
}

/** In the order of their mouths along the road, then the three that have none. */
export const DELVES = deepFreeze({
  cellar: {
    name: 'The Root Cellar', subtitle: 'What the Ashwood kept for winter', about: 'A stair under the dead trees. It comes up in the snow.',
    lore: ['They stored apples here. Then they stored each other.'],
    hue: '#b0763f', deep: '#1a1114', scene: 'roots', dark: 0.5,
    rooms: ['entry', 'hall', 'pits', 'down', 'hidden', 'up', 'chamber', 'vault'],
    light: ['ghoul', 'beetle'], heavy: 'bloat', warden: 'ghoul-warden', reward: 220, chest: 45,
  },
  barrow: {
    name: 'The Barrow of Nine Kings', subtitle: 'Eight of them are sleeping', about: 'Nine names over the door. One has been scratched out from inside.',
    lore: ['Eight crowns on eight stones. The ninth stone is warm.'],
    hue: '#7fa08a', deep: '#0f1518', scene: 'barrow', dark: 0.55,
    rooms: ['entry', 'down', 'nave', 'split', 'up', 'causeway', 'chamber', 'vault'],
    light: ['ghoul', 'wight'], heavy: 'lantern', warden: 'lantern-warden', reward: 280, chest: 55,
  },
  foundry: {
    name: 'The Slag Foundry', subtitle: 'The hammers never cooled', about: 'Heat comes up the stair. So does the sound of work.',
    lore: ['Nobody ordered these swords. Nobody stopped ordering them either.'],
    hue: '#e0703a', deep: '#1c0d10', scene: 'foundry', dark: 0.45,
    rooms: ['entry', 'nave', 'causeway', 'down', 'hall', 'pits', 'up', 'chamber', 'vault'],
    light: ['imp', 'bloat'], heavy: 'flayer', warden: 'flayer-warden', reward: 350, chest: 65,
  },
  undercrown: {
    name: 'The Undercrown', subtitle: 'The city fell into its own cellars', about: 'A street leads down, with lamps still lit along it.',
    lore: ['The court moved below when the sky fell. It still sits on Thursdays.'],
    hue: '#9a86d6', deep: '#100e1e', scene: 'glass', dark: 0.58,
    rooms: ['entry', 'split', 'down', 'nave', 'hidden', 'causeway', 'up', 'hall', 'chamber', 'vault'],
    light: ['stalker', 'lantern'], heavy: 'rustknight', warden: 'stalker-warden', reward: 430, chest: 75,
  },
  oubliette: {
    name: 'The Hangman’s Oubliette', subtitle: 'For those the rope was too good for', about: 'A hatch under the gallows. The bolt is on this side.',
    lore: ['Count the marks on the wall. They stop. Then they start again in another hand.'],
    hue: '#c98a5a', deep: '#150d12', scene: 'barrow', dark: 0.62,
    rooms: ['entry', 'down', 'pits', 'split', 'nave', 'hall', 'causeway', 'up', 'chamber', 'vault'],
    light: ['ghoul', 'stalker'], heavy: 'flayer', warden: 'flayer-warden', reward: 520, chest: 85,
  },
  rootvault: {
    name: 'The Root Vault', subtitle: 'Where the blossom drinks', about: 'The roots go down here. Something at the bottom is feeding them.',
    lore: ['Do not cut them. They scream up in the orchard.'],
    hue: '#d4627c', deep: '#180c16', scene: 'roots', dark: 0.6,
    rooms: ['entry', 'hidden', 'causeway', 'down', 'nave', 'split', 'pits', 'up', 'hall', 'chamber', 'vault'],
    light: ['bloat', 'stalker'], heavy: 'flayer', warden: 'lantern-warden', reward: 620, chest: 95,
  },
  moonwell: {
    name: 'The Drowned Moon', subtitle: 'You were not told about this', about: '',
    lore: ['It fell in the night, and they built the tomb over it so nobody would ask.'],
    hue: '#8fd6e8', deep: '#081420', scene: 'stars', dark: 0.35, secret: true,
    rooms: ['entry', 'causeway', 'up', 'nave', 'pits', 'up', 'causeway', 'vault'],
    light: ['imp', 'wight'], heavy: 'lantern', warden: '', reward: 600, chest: 120,
  },
  hush: {
    name: 'The Hush', subtitle: 'Put nothing down. It will be taken', about: '',
    lore: ['If you can hear your own steps, it has already passed you.'],
    hue: '#6f7a9c', deep: '#07070d', scene: 'glass', dark: 0.94, secret: true,
    rooms: ['entry', 'hall', 'split', 'hidden', 'down', 'hall', 'vault'],
    light: ['stalker', 'stalker'], heavy: 'stalker', warden: '', reward: 750, chest: 130,
  },
  cradle: {
    name: 'The Cradle of Teeth', subtitle: 'Everything here was somebody’s favourite', about: '',
    lore: ['She sang to them. They are still listening for it.'],
    hue: '#ff6a72', deep: '#16060c', scene: 'teeth', dark: 0.5, secret: true,
    rooms: ['entry', 'chamber', 'down', 'chamber', 'up', 'chamber', 'vault'],
    light: ['ghoul', 'bloat'], heavy: 'flayer', warden: 'ghoul-warden lantern-warden flayer-warden', reward: 1200, chest: 150,
  },
} as const satisfies Record<string, Delve>);
export type DelveId = keyof typeof DELVES;
export const DELVE_IDS = Object.keys(DELVES) as DelveId[];
export const isDelve = (id: string): id is DelveId => Object.hasOwn(DELVES, id);
/** The six with a mouth and an exit on the road, in road order. */
export const OPEN_DELVES = DELVE_IDS.filter((id) => !(DELVES[id] as Delve).secret);
export const delve = (id: DelveId): Delve => DELVES[id];

/** The save flag a fallen warden leaves: `delve.<id>.<n>`, n counting a delve's wardens from 0. */
export const wardenFlag = (id: DelveId, n: number): string => `delve.${id}.${n}`;
export const wardensOf = (id: DelveId): readonly string[] => delve(id).warden.split(' ').filter(Boolean);
/** How many wardens still stand between the wanderer and the far door. */
export const wardensLeft = (id: DelveId, flags: Readonly<Record<string, boolean>>): number =>
  wardensOf(id).filter((_, n) => !flags[wardenFlag(id, n)]).length;

/** Which tombs along the road hide a door, by their order on it, and to where. */
export const SECRET_DOORS: readonly { tomb: number; to: DelveId }[] = deepFreeze([
  { tomb: 0, to: 'moonwell' },
  { tomb: 1, to: 'hush' },
  { tomb: 2, to: 'cradle' },
]);
