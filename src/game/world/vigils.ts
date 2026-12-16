import { KEEPERS, VIGILS, type Vigil } from '../data/vigils.ts';
import type { AreaDef, EntityDef } from './types.ts';

const px = (c: number) => c * 16 + 8;
const at = (c: number, row = 12) => ({ x: px(c), y: row * 16 });

export function vigil(id: Vigil): AreaDef {
  const v = VIGILS[id];
  const rows = 15;
  const grid = Array.from({length: rows}, (_, y) => Array.from({length: v.cols}, (_, x): string =>
    y >= 12 || !x || x === v.cols - 1 ? '#' : '.'));
  const entities: EntityDef[] = [
    { kind: 'door', ...at(2), to: { area: v.haven, spawn: 'return' }, verb: 'Return to town', sprite: 'prop.door' },
    { kind: 'sign', ...at(7), sprite: 'prop.signpost', name: KEEPERS[v.foe].name, verb: 'Read the oath',
      lines: [v.lore, v.clue, 'Break all the seals to open the far gate. Fallen keepers stay fallen. Search the high road for armour.',
        id === 'charnel' ? 'The last sexton sounds a third toll. Watch the ground behind you.' : 'The last keeper echoes the rites of the road behind you. Watch for a second colour.'] },
    { kind: 'shrine', ...at(v.shrine), sprite: 'prop.shrine', id: id + '-rest', name: 'Watchfire', verb: 'Rest' },
    { kind: 'door', ...at(v.cols - 4), to: { area: v.realm, spawn: 'entry' }, verb: 'Cross the seal', sprite: 'prop.door', glow: [43, .8] },
  ];
  for (const [x,y,width] of v.ledges) grid[y].fill('=', x, x + width);
  for (const [x,height,width] of v.ruins)
    for (let y=12-height; y<12; y++) grid[y].fill('#',x,x+width);
  for (const [a,b] of v.spikes) grid[11].fill(id === 'soundings' || a > v.shrine ? 't' : '^', a, b + 1);
  for (const c of v.guards) entities.push({ kind: 'foe', foe: v.foe, ...at(c) });
  for (const c of v.blades) entities.push({ kind: 'blade', sprite: 'prop.blade', ...at(c, 3), len: 132, amp: .54, period: 2.6, offset: .25 });
  for (const [c, y] of v.caches) entities.push({ kind: 'chest', ...at(c,y), id: id + '-' + c, verb: 'Claim armour',
    name: v.name, lines: [v.lore], glow: [28,.58] });
  for (let c = 10; c < v.cols - 6; c += 12) {
    if (grid[11][c] === '.' && !entities.some(e => Math.abs(e.x-px(c)) < 28))
      entities.push({ kind: 'lamp', ...at(c), glow: [50,.7], back: true });
  }
  return { id, name: v.name, subtitle: 'Break the seals  ·  ' + v.guards.length + ' keepers', cols: v.cols, rows,
    tiles: grid.map(row => row.join('')), entities, theme: 'crypt', outdoor: false, dark: .32,
    spawns: { entry: px(4), crossing: px(v.cols-6), [id + '-rest']: px(v.shrine) } };
}
