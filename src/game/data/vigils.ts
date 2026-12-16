import { deepFreeze } from './freeze.ts';

// Distances in world pixels, durations in seconds. The release locks a pattern in place.
export const KEEPERS = deepFreeze({
  sexton: { name: 'Cinder Sexton', row: 0, hp: 5, damage: 1, range: 92, tell: .83, rest: 1.18, interval: .36, souls: 9, xp: 12 },
  mourner: { name: 'Brine Widow', row: 1, hp: 7, damage: 1, range: 113, tell: .76, rest: 1.02, interval: .34, souls: 12, xp: 16 },
  augur: { name: 'Blind Astronomer', row: 2, hp: 9, damage: 2, range: 128, tell: .72, rest: .98, interval: .31, souls: 16, xp: 21 },
  herald: { name: 'Gilded Apostate', row: 3, hp: 12, damage: 2, range: 132, tell: .67, rest: .94, interval: .32, souls: 21, xp: 26 },
});
export type KeeperKind = keyof typeof KEEPERS;
export const CAST = deepFreeze({ active: .16, fade: .24, alertHeight: 73, echoDelay: .36, strideLimit: 50, turn: .24, flaskChance: .17 });

// Ruins are solid steps [left, height, width]. Platform triples are left column, row, length. Pairs of columns delimit spike beds.
export const VIGILS = deepFreeze({
  charnel: {
    haven: 'hartgate', realm: 'crypt', name: 'The Cinder Stair', foe: 'sexton', suit: 'vestry', relic: 'coal-key',
    clue: 'Jump the funeral fires. The sexton kneels after the second toll.',
    lore: 'They carried the names of the nameless up these stairs, one coal for each soul.',
    ruins: [[23,1,3],[30,2,3],[58,1,3],[65,2,2]], cols: 84, shrine: 42, hue: '#ff924e', ridge: '#492537', guards: [17, 54, 73],
    ledges: [[21,10,5],[26,8,5],[31,6,5],[35,9,4],[58,10,4],[62,8,6],[67,10,3]],
    spikes: [[26,28],[61,63]], caches: [[33,6],[65,8]], blades: [],
  },
  soundings: {
    haven: 'lastbell', realm: 'vesper', name: 'The Soundless Locks', foe: 'mourner', suit: 'wake', relic: 'salt-cup',
    clue: 'The two tides meet where you stood. Move after the bell, then leap the wake.',
    lore: 'The last ferryman turned his cup upside down. No more passengers for the king.',
    ruins: [[25,1,2],[41,2,3],[49,1,3],[70,2,3]], cols: 96, shrine: 46, hue: '#7de1cf', ridge: '#153942', guards: [16, 36, 59, 85],
    ledges: [[9,10,4],[19,10,4],[23,8,4],[27,6,5],[39,9,5],[49,10,4],[63,10,5],[68,8,4],[73,6,6],[78,9,3]],
    spikes: [[21,23],[28,29],[66,68],[75,77]], caches: [[29,6],[76,6]], blades: [52],
  },
  orbits: {
    haven: 'meridian', realm: 'stjernheim', name: 'The Broken Ephemeris', foe: 'augur', suit: 'equinox', relic: 'night-orb',
    clue: 'Starfall marks your last step. Leave the beam, then step back between the twins.',
    lore: 'These tables predict every eclipse but one. The missing night is still overhead.',
    ruins: [[21,1,2],[35,2,2],[46,1,2],[69,1,2],[76,2,2],[85,1,2]], cols: 108, shrine: 51, hue: '#b7a1ff', ridge: '#302555', guards: [17, 41, 64, 92, 98],
    ledges: [[20,10,4],[25,8,4],[30,6,4],[35,4,5],[43,9,4],[54,10,6],[68,10,4],[73,8,4],[78,6,4],[83,4,6],[90,8,4]],
    spikes: [[24,26],[32,34],[56,58],[72,74],[81,83]], caches: [[37,4],[86,4]], blades: [29,78],
  },
  eclipse: {
    haven: 'vigil', realm: 'aurelheim', name: 'The Uncrowned March', foe: 'herald', suit: 'votive', relic: 'oath-quill',
    clue: 'Leap the sweeping light. The crown falls last. Slip behind its bearer.',
    lore: 'Each soldier broke a point from the royal crown. Each point grew into a new sun.',
    ruins: [[20,1,2],[28,2,2],[54,1,2],[61,2,2],[77,1,3],[85,2,3],[94,1,2]], cols: 120, shrine: 57, hue: '#ffda80', ridge: '#4d3137', guards: [16, 38, 46, 71, 101, 110],
    ledges: [[18,10,4],[23,8,4],[28,6,4],[33,4,5],[41,9,4],[50,10,4],[61,10,6],[75,10,5],[81,8,4],[86,6,4],[91,4,5],[97,7,5],[104,9,3]],
    spikes: [[22,24],[31,33],[50,52],[63,65],[80,82],[90,92]], caches: [[35,4],[94,4]], blades: [27,61,86],
  },
} as const);
export type Vigil = keyof typeof VIGILS;
export const vigilIds = Object.keys(VIGILS) as Vigil[];
export function isVigil(id: string): id is Vigil { return Object.hasOwn(VIGILS, id); }
export const seal = (id: Vigil, col: number) => 'seal.' + id + '.' + col;
export function remaining(id: Vigil, flags: Readonly<Record<string, boolean>>) {
  return VIGILS[id].guards.filter(col => !flags[seal(id, col)]);
}
