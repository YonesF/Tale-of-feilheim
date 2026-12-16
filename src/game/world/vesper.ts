import { isVigil, VIGILS } from '../data/vigils.ts';
import { isHaven } from './havens.ts';
import { FEN } from '../data/vesper.ts';
import type { AreaDef, AreaId, EntityDef } from './types.ts';

export function unlocked(id: AreaId, flags: Readonly<Record<string, boolean>>): boolean {
  if (isVigil(id)) id = VIGILS[id].realm;
  const town=id.split('.')[0];
  if(isHaven(town)) id=town;
  if (id === 'lastbell') id = 'vesper';
  if (id === 'meridian') id = 'stjernheim';
  if (id === 'vigil') id = 'aurelheim';
  if (id === 'vesper') return !!flags.guardian;
  if (id === 'stjernheim') return !!flags.guardian && !!flags.maera;
  // The golden memory waits beyond the stopped sky: Sorenna's fall opens it.
  if (id === 'aurelheim') return !!flags.guardian && !!flags.maera && !!flags.sorenna;
  return true;
}

export function vesper(): AreaDef {
  const cols = 120,
    rows = 15;
  const grid = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (_, x): string => (y >= 12 || !x || x === cols - 1 ? '#' : '.')),
  );
  for (const [x, y, width] of [
    [11, 10, 4],
    [16, 8, 5],
    [22, 6, 6],
    [28, 8, 4],
    [36, 10, 7],
    [52, 10, 4],
    [51, 7, 5],
    [55, 8, 2],
    [57, 5, 7],
    [65, 8, 4],
    [73, 10, 6],
    [80, 8, 4],
  ])
    grid[y].fill('=', x, x + width);
  // A blind underpass below the singers' loft. Its east entrance is behind a curtain of rushes.
  grid[9].fill('#', 43, 52);
  for (let y = 10; y <= 11; y++) grid[y][43] = '#';
  for (let y = 10; y <= 11; y++) grid[y].fill('#', 74, 78);
  for (let y = 0; y < 12; y++) grid[y][FEN.gate] = grid[y][FEN.exit] = 'G';
  const px = (c: number) => c * 16 + 8;
  const at = (c: number, r = 12) => ({ x: px(c), y: r * 16 });
  const entities: EntityDef[] = [
    {
      kind: 'door',
      ...at(2),
      sprite: 'prop.door',
      verb: 'Return to Lastbell Wharf',
      to: { area: 'lastbell', spawn: 'return' },
    },
    {
      kind: 'sign',
      ...at(7),
      sprite: 'prop.signpost',
      name: 'Bell ferry',
      verb: 'Read',
      lines: [
        'Jump the gold reeds, low lights and wide oar. When a pillar finds your shadow, move.',
        'Maera rang the drowned home. On the last night the king ordered her to ring them back to war.',
      ],
    },
    { kind: 'trigger', ...at(33), title: 'The Choir Loft', subtitle: 'The tithe lies above the singers' },
    {
      kind: 'chest',
      ...at(25, 6),
      id: 'fen-tithe',
      verb: 'Open',
      lines: ['A ferry fare for each empty suit of armour.'],
    },
    { kind: 'chest', ...at(61, 5), id: 'fen-loft', verb: 'Recover relic', relic: true },
    {
      kind: 'chest',
      ...at(46),
      id: 'fen-reed',
      verb: 'Search reeds',
      lines: ['Her last passenger carried a golden memory.'],
    },
    { kind: 'shrine', ...at(39), id: 'reed', sprite: 'prop.shrine', verb: 'Rest', name: 'Reed chapel' },
    { kind: 'shrine', ...at(87), id: 'choir', sprite: 'prop.shrine', verb: 'Rest', name: 'Last ferry' },
    { kind: 'trigger', ...at(85), title: 'The Last Ferry', subtitle: 'Rest before the crossing' },
    {
      kind: 'sign',
      ...at(90),
      sprite: 'prop.signpost',
      verb: 'Read',
      name: 'The bell rope',
      lines: [
        'She cut the rope instead. Her choir sank in silence. Free her and a way will open to the sky above.',
        'Leap the low toll. Lure the falling bell over her crown, then slip away.',
        'Jump the low lights. Stay grounded when they return.',
        'Jump when the tides meet. The choir sings twice. Step back into the first note. Strike when the golden ring fades.',
      ],
    },
  ];
  for (const [foe, c, row] of [
    ['vent', 14],
    ['skiff', 22],
    ['cantor', 32],
    ['vent', 49, 9],
    ['cantor', 59],
    ['vent', 62],
    ['skiff', 69],
    ['cantor', 79],
    ['maera', 107],
  ] as const)
    entities.push({ kind: 'foe', foe, ...at(c, row) });
  return {
    id: 'vesper',
    name: 'Vesperfen',
    subtitle: 'The bells beneath the flood',
    cols,
    rows,
    theme: 'cave',
    outdoor: false,
    dark: 0.14,
    tiles: grid.map((row) => row.join('')),
    entities,
    spawns: { entry: px(4), reed: px(39), choir: px(87), memory: px(111) },
    arena: { trigger: px(94), gates: [FEN.gate, FEN.exit], rows: [0, 11] },
  };
}
