/**
 * The handcrafted kingdom. Terrain is described as height runs and then
 * rasterised into a tile grid. Tile legend:
 *   .  air            #  ground (top tile drawn automatically)
 *   B  stone block    =  one-way plank       F  interior floor
 *   I  illusory wall (drawn like stone, but you can walk through it)
 */
import { havens, rooms } from './havens.ts';
import { vigil } from './vigils.ts';
import { vesper } from './vesper.ts';
import { stjernheim } from './stjernheim.ts';
import { journeySorted } from '../../content/journey.ts';
import { skillTree } from '../../content/skills.ts';
import { TOWN } from '../../content/town.ts';
import { FACADE_DOOR_X, FRAMES } from '../../generated/atlas.ts';
import type { AreaDef, AreaId, EntityDef } from './types.ts';
import { crypt } from './crypt.ts';
import { undercroft } from './undercroft.ts';
import { champions } from './champions.ts';
import { colosseum } from './colosseum.ts';
import { wilds } from './wilds.ts';
import { buildDelve } from './delves.ts';
import { DELVE_IDS, type DelveId } from '../data/delves.ts';

export const T = 16;
const ROWS = 15;

type Grid = string[][];

function grid(cols: number): Grid {
  return Array.from({ length: ROWS }, () => Array<string>(cols).fill('.'));
}
function fill(g: Grid, x0: number, x1: number, y0: number, y1: number, ch: string): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g[y][x] = ch;
}
/** Ground runs: [startCol, surfaceRow]; each run lasts until the next. */
function terrain(g: Grid, runs: Array<[number, number]>, cols: number): void {
  runs.forEach(([x0, row], i) => {
    const x1 = (runs[i + 1]?.[0] ?? cols) - 1;
    fill(g, x0, x1, row, ROWS - 1, '#');
  });
}
function surfaceRow(g: Grid, col: number): number {
  for (let y = 0; y < ROWS; y++) if ('#BF'.includes(g[y][col])) return y;
  return ROWS;
}
const px = (col: number) => col * T + T / 2;

/** A house front; `label` names what waits inside in the door's prompt. */
function facade(name: string, leftCol: number, groundY: number, to?: { area: AreaId; spawn: string }, label?: string): EntityDef[] {
  const w = FRAMES[`facade.${name}.0`]?.[2] ?? FRAMES[`facade.${name}`][2];
  const doorX = leftCol * T + (FACADE_DOOR_X[name] ?? w / 2);
  const list: EntityDef[] = [{ kind: 'facade', x: leftCol * T + w / 2, y: groundY, sprite: `facade.${name}`, back: true }];
  if (to) list.push({ kind: 'door', x: doorX, y: groundY, to, verb: 'Enter', name: label });
  return list;
}

// ── The kingdom (outdoor) ─────────────────────────────────────────────────
function kingdom(): AreaDef {
  const cols = 200;
  const g = grid(cols);
  terrain(
    g,
    [
      [0, 12], [32, 11], [36, 10], [40, 11], [44, 12],
      [120, 11], [128, 10], [136, 11], [144, 12], [152, 11], [160, 12], [172, 11],
    ],
    cols,
  );
  fill(g, 0, 0, 0, ROWS - 1, 'B');
  fill(g, cols - 1, cols - 1, 0, ROWS - 1, 'B');
  fill(g, 4, 5, 2, 11, 'I');
  fill(g, 36, 39, 8, 8, '=');
  const gy = (col: number) => surfaceRow(g, col) * T;
  const at = (col: number) => ({ x: px(col), y: gy(col) });

  const gap = Math.min(7, Math.floor((168 - 105) / Math.max(1, journeySorted.length - 1)));
  const milestoneCols = journeySorted.map((_, i) => 105 + i * gap);
  const mausoleumX = px(21);
  const entities: EntityDef[] = [
    // Awakening Grounds
    { kind: 'chest', ...at(2), id: 'secret', panel: { kind: 'loot', id: 'secret' }, verb: 'Open' },
    { kind: 'decor', ...at(3), sprite: 'prop.bones' },
    { kind: 'decor', ...at(7), sprite: 'prop.fern' },
    { kind: 'decor', ...at(8), sprite: 'prop.tomb' },
    { kind: 'crow', x: px(8), y: gy(8) - 13, sprite: 'prop.crow', name: 'Crow', lines: ['Caw. Some walls are not what they seem… caw!'], verb: 'Listen' },
    { kind: 'decor', ...at(13), sprite: 'prop.cross' },
    { kind: 'decor', ...at(14), sprite: 'prop.fern' },
    {
      kind: 'npc',
      ...at(16),
      sprite: 'npc.elder',
      name: 'Old Wanderer',
      flip: true,
      verb: 'Talk',
      lines: [
        ...TOWN.welcome,
        // {walk}, {jump} and the rest name the keys or the gamepad's buttons (systems/prompts.ts, D-035).
        'Walk with {walk}, jump with {jump}, and press {interact} to talk, read and open. {map} shows the map, and {pause} pauses: settings, controls and the way back to the title screen.',
        'Strike with {strike} and dash with {dash} — the straw post by the mausoleum will not mind.',
        TOWN.crypt,
      ],
    },
    { kind: 'decor', ...at(18), sprite: 'prop.grave' },
    { kind: 'decor', x: mausoleumX, y: gy(21), sprite: 'prop.mausoleum', back: true },
    { kind: 'door', x: mausoleumX, y: gy(21), to: { area: 'hartgate', spawn: 'entry' }, verb: 'Hartgate · Road to the Hollow Crypt' },
    { kind: 'foe', foe: 'dummy', ...at(24) },
    { kind: 'decor', ...at(26), sprite: 'prop.deadtree', back: true },
    { kind: 'sign', ...at(27), sprite: 'prop.signpost', name: 'Signpost', verb: 'Read', lines: ['East → the town of Feilheim, the Forgotten Road and, at its end, the Bonfire.', 'Down → the Hollow Crypt, for those who seek a fight. Nothing there is required.'] },
    { kind: 'lamp', ...at(30) },
    { kind: 'decor', ...at(33), sprite: 'prop.swordstone' },
    { kind: 'decor', ...at(34), sprite: 'prop.rock' },
    { kind: 'chest', x: px(37) + 8, y: 8 * T, id: 'hill', panel: TOWN.hillChest, verb: 'Open' },
    { kind: 'decor', ...at(39), sprite: 'prop.mushroom' },
    { kind: 'decor', ...at(42), sprite: 'prop.bush' },
    { kind: 'decor', ...at(44), sprite: 'prop.fern' },
    // Gate and town
    { kind: 'decor', x: px(48), y: gy(48), sprite: 'prop.gate', back: true },
    { kind: 'trigger', x: px(48), y: gy(48), title: 'Feilheim', subtitle: 'The town of memories' },
    ...facade('hall', 53, gy(53), { area: 'hall', spawn: 'entry' }, TOWN.doors.hall),
    { kind: 'lamp', ...at(61) },
    ...facade('library', 63, gy(63), { area: 'library', spawn: 'entry' }, TOWN.doors.library),
    { kind: 'lamp', ...at(70) },
    ...facade('guild', 72, gy(72), { area: 'guild', spawn: 'entry' }, TOWN.doors.guild),
    { kind: 'lamp', ...at(80) },
    ...facade('forge', 82, gy(82)),
    {
      kind: 'npc',
      ...at(87),
      sprite: 'npc.smith',
      name: 'Blacksmith',
      flip: true,
      verb: 'Talk',
      lines: ['I can set a hart rivet in your gear. It will hold even when you change your armour.'],
    },
    { kind: 'decor', ...at(89), sprite: 'prop.anvil' },
    { kind: 'decor', ...at(91), sprite: 'prop.rack', back: true },
    { kind: 'decor', ...at(93), sprite: 'prop.barrel' },
    // The Cloakwright's stall (T-046, D-038): capes for souls.
    { kind: 'stall', ...at(96), sprite: 'prop.capestall', name: 'The Cloakwright', verb: 'Browse capes', back: true },
    // The East Road (T-069): out of the town into the Wildlands. Beside the Cloakwright since T-140.
    { kind: 'door', ...at(102), sprite: 'prop.gate', to: { area: 'wilds', spawn: 'west' }, verb: 'Travel', name: 'The East Road', back: true },
    { kind: 'sign', ...at(99), sprite: 'prop.signpost', name: 'Signpost', verb: 'Read', lines: [TOWN.roadSign] },
    // The Colosseum (T-146), past the East Road's gate.
    { kind: 'door', ...at(109), sprite: 'col.gate', to: { area: 'colosseum', spawn: 'entry' }, verb: 'Enter', name: 'The Colosseum', back: true, glow: [84, 0.9] },
    { kind: 'trigger', x: px(101), y: gy(101), title: 'The Forgotten Road', subtitle: TOWN.subtitles.road },
    // The road: one milestone per journey entry, oldest first.
    ...journeySorted.map((j, i): EntityDef => ({
      kind: 'milestone',
      ...at(milestoneCols[i]),
      sprite: 'prop.milestone',
      id: j.id,
      name: j.period,
      panel: { kind: 'journey', id: j.id },
      verb: 'Read',
    })),
    { kind: 'decor', ...at(113), sprite: 'prop.statue', back: true },
    { kind: 'lamp', ...at(116) },
    { kind: 'decor', ...at(122), sprite: 'prop.rock' },
    { kind: 'decor', ...at(126), sprite: 'prop.grave', back: true },
    { kind: 'decor', ...at(129), sprite: 'prop.deadtree', back: true },
    { kind: 'decor', ...at(133), sprite: 'prop.runestone' },
    { kind: 'lamp', ...at(137) },
    { kind: 'decor', ...at(141), sprite: 'prop.bones' },
    { kind: 'decor', ...at(144), sprite: 'prop.rock' },
    { kind: 'decor', ...at(147), sprite: 'prop.fern' },
    { kind: 'decor', ...at(150), sprite: 'prop.deadtree', back: true },
    { kind: 'decor', ...at(155), sprite: 'prop.grave', back: true },
    { kind: 'lamp', ...at(158) },
    { kind: 'decor', ...at(162), sprite: 'prop.mushroom' },
    { kind: 'decor', ...at(165), sprite: 'prop.deadtree', back: true },
    { kind: 'decor', ...at(168), sprite: 'prop.fern' },
    { kind: 'trigger', x: px(171), y: gy(171), title: 'The Bonfire', subtitle: TOWN.subtitles.bonfire },
    // The old well (T-055): the way down to the first dig site.
    { kind: 'door', ...at(50), sprite: 'dig.well', to: { area: 'well', spawn: 'entry' }, verb: 'Climb down', name: 'The old well' },
    { kind: 'decor', ...at(176), sprite: 'prop.bush' },
    { kind: 'bonfire', ...at(184), panel: { kind: 'contact' }, verb: 'Rest' },
    { kind: 'sign', ...at(190), sprite: 'prop.signpost', name: 'Signpost', verb: 'Read', lines: [TOWN.eastSign] },
    { kind: 'decor', ...at(195), sprite: 'prop.cross' },
  ];

  return {
    id: 'kingdom',
    name: 'The Awakening Grounds',
    subtitle: 'Home',
    cols,
    rows: ROWS,
    tiles: g.map((r) => r.join('')),
    outdoor: true,
    theme: 'kingdom',
    entities,
    spawns: {
      start: px(11),
      crypt: mausoleumX,
      hall: entities.find((e) => e.kind === 'door' && e.to?.area === 'hall')!.x,
      library: entities.find((e) => e.kind === 'door' && e.to?.area === 'library')!.x,
      guild: entities.find((e) => e.kind === 'door' && e.to?.area === 'guild')!.x,
      smith: px(85),
      cloakwright: px(94),
      road: px(103),
      bonfire: px(181),
      well: px(50),
      east: px(101),
      arena: px(109),
    },
    landmarks: [
      { label: 'Awakening', x: px(11) },
      { label: 'Crypt', x: mausoleumX },
      { label: 'Well', x: px(50) },
      { label: 'Hall', x: px(56) },
      { label: 'Library', x: px(66) },
      { label: 'Guild', x: px(75) },
      { label: 'Smith', x: px(87) },
      { label: 'East Road', x: px(102) },
      // Along the road, not at its start: the gate's glyph stands there.
      { label: 'Road', x: px(120) },
      { label: 'Bonfire', x: px(184) },
    ],
  };
}

// ── Interiors ─────────────────────────────────────────────────────────────
function room(id: AreaId, name: string, subtitle: string, cols: number, entities: (gy: number) => EntityDef[]): AreaDef {
  const g = grid(cols);
  fill(g, 0, cols - 1, 12, ROWS - 1, 'F');
  fill(g, 0, 0, 0, ROWS - 1, 'B');
  fill(g, cols - 1, cols - 1, 0, ROWS - 1, 'B');
  fill(g, 0, cols - 1, 0, 1, 'B');
  const gy = 12 * T;
  const back: EntityDef = { kind: 'door', x: px(2), y: gy, sprite: 'prop.door', to: { area: 'kingdom', spawn: id }, verb: 'Leave', back: true };
  return {
    id,
    name,
    subtitle,
    cols,
    rows: ROWS,
    tiles: g.map((r) => r.join('')),
    outdoor: false,
    theme: 'interior',
    entities: [back, ...entities(gy)],
    spawns: { entry: px(3) },
  };
}

function hall(): AreaDef {
  return room('hall', 'The Hall of Memories', TOWN.subtitles.hall, 29, (gy) => [
    { kind: 'torch', x: px(4) + 8, y: 8 * T },
    { kind: 'decor', x: px(7), y: gy - 40, sprite: 'prop.window', back: true },
    { kind: 'decor', x: px(10), y: gy - 56, sprite: 'prop.banner', back: true },
    { kind: 'wisp', x: px(8), y: gy - 18, sprite: 'prop.wisp', name: 'Memory', verb: 'Listen', ...TOWN.hall.wisp },
    { kind: 'portrait', x: px(13), y: gy - 44, sprite: 'prop.portrait', name: 'Portrait', verb: 'Inspect', ...TOWN.hall.portrait, back: true },
    { kind: 'decor', x: px(19), y: gy - 40, sprite: 'prop.window', back: true },
    { kind: 'decor', x: px(16), y: gy - 56, sprite: 'prop.banner', back: true },
    { kind: 'decor', x: px(22), y: gy - 56, sprite: 'prop.banner', back: true },
    { kind: 'decor', x: px(25), y: gy - 40, sprite: 'prop.window', back: true },
    { kind: 'pedestal', x: px(17), y: gy, sprite: 'prop.trophy', verb: 'Inspect', ...TOWN.hall.keepsakes[0] },
    { kind: 'pedestal', x: px(20), y: gy, sprite: 'prop.trophy', verb: 'Inspect', ...TOWN.hall.keepsakes[1] },
    { kind: 'pedestal', x: px(23), y: gy, sprite: 'prop.scroll', verb: 'Inspect', ...TOWN.hall.keepsakes[2] },
    { kind: 'pedestal', x: px(26), y: gy, sprite: 'prop.medal', verb: 'Inspect', ...TOWN.hall.keepsakes[3] },
    { kind: 'torch', x: px(27) + 6, y: 8 * T },
  ]);
}

function library(): AreaDef {
  const branches = skillTree.map((b) => b.id);
  return room('library', 'The Ancient Library', TOWN.subtitles.library, 30, (gy) => [
    { kind: 'torch', x: px(4) + 8, y: 8 * T },
    { kind: 'npc', x: px(5), y: gy, sprite: 'npc.archivist', name: 'Archivist', verb: 'Talk', lines: [TOWN.archivist] },
    ...[7, 10, 13, 16, 19, 22, 25].map((c): EntityDef => ({ kind: 'decor', x: px(c) + 8, y: gy, sprite: 'prop.bookshelf', back: true })),
    ...branches.map((b, i): EntityDef => ({
      kind: 'lectern',
      x: px(8 + i * 3),
      y: gy,
      sprite: 'prop.lectern',
      id: b,
      name: skillTree[i].name,
      verb: 'Read',
      panel: { kind: 'skills', branch: b },
    })),
    { kind: 'decor', x: px(27), y: gy, sprite: 'prop.candles' },
    { kind: 'torch', x: px(28) + 6, y: 8 * T },
  ]);
}

function guild(): AreaDef {
  return room('guild', 'The Guild Hall', 'Lodge contracts', 26, (gy) => [
    { kind: 'torch', x: px(4) + 8, y: 8 * T },
    { kind: 'npc', x: px(6), y: gy, sprite: 'npc.guildmaster', name: 'Guild Master', verb: 'Talk', lines: ['Our lodges share a ledger. Take a job here and collect your pay at any gate.'] },
    { kind: 'decor', x: px(9), y: gy - 56, sprite: 'prop.banner', back: true },
    { kind: 'board', x: px(12), y: gy, sprite: 'prop.questboard', name: 'Quest board', verb: 'Read' },
    { kind: 'torch', x: px(14) + 8, y: 8 * T },
    { kind: 'decor', x: px(15), y: gy - 56, sprite: 'prop.banner', back: true },
    { kind: 'pedestal', x: px(17), y: gy, sprite: 'prop.trophy', verb: 'Inspect', ...TOWN.guild.trophies[0] },
    { kind: 'pedestal', x: px(19), y: gy, sprite: 'prop.trophy', verb: 'Inspect', ...TOWN.guild.trophies[1] },
    { kind: 'decor', x: px(21), y: gy, sprite: 'prop.rack', back: true },
    { kind: 'decor', x: px(23), y: gy, sprite: 'prop.rack', back: true },
    { kind: 'decor', x: px(24) + 4, y: gy, sprite: 'prop.barrel' },
  ]);
}

export function buildWorld(): Record<Exclude<AreaId, 'aurelheim'>, AreaDef> {
  const delves = Object.fromEntries(DELVE_IDS.map((id) => [id, buildDelve(id)])) as Record<DelveId, AreaDef>;
  return { ...rooms, ...havens, ...delves,
    charnel: vigil('charnel'), soundings: vigil('soundings'), orbits: vigil('orbits'), eclipse: vigil('eclipse'),
    vesper: vesper(), stjernheim: stjernheim(), kingdom: kingdom(), hall: hall(), library: library(), guild: guild(), crypt: crypt(), well: undercroft(), wilds: wilds(), colosseum: colosseum(), champions: champions() };
}
