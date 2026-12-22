/** The Ossuary Colosseum's floor (T-146): one wide ring of sand between two gates. What stands round it is painted. */
import { COLOSSEUM as C } from '../data/colosseum.ts';
import type { AreaDef } from './types.ts';

const T = 16;
const px = (c: number) => c * T + T / 2;

export function colosseum(): AreaDef {
  const tiles = Array.from({ length: C.rows }, (_, r) =>
    Array.from({ length: C.cols }, (_, c) => (r >= C.floor || c < C.ring[0] || c > C.ring[1] ? '#' : C.ledges.some(([row, a, b]) => r === row && c >= a && c <= b) ? '=' : '.')).join(''));
  const y = C.floor * T;
  return {
    id: 'colosseum',
    name: 'The Ossuary Colosseum',
    subtitle: 'Twenty-five bouts. Nobody has seen the last',
    cols: C.cols,
    rows: C.rows,
    tiles,
    outdoor: false,
    theme: 'crypt',
    dark: 0.14,
    entities: [
      { kind: 'door', x: px(C.gate), y, sprite: 'col.door', to: { area: 'kingdom', spawn: 'arena' }, verb: 'Leave', name: 'the Colosseum' },
      { kind: 'door', id: 'hall-gate', x: px(15), y, sprite: 'honour.gate', to: { area: 'champions', spawn: 'entry' }, verb: 'Enter', name: 'Hall of Champions' },
      { kind: 'tablet', x: px(C.gong), y, id: 'gong', sprite: 'col.gong', name: 'the gong', verb: 'Strike', glow: [52, 0.8] },
    ],
    spawns: { entry: px(C.gate + 3), trophies: px(15) },
    spawnRows: { entry: C.floor - 4, trophies: C.floor - 1 },
  };
}
