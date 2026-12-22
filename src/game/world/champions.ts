import { BOUTS } from '../data/colosseum.ts';
import type { AreaDef, EntityDef } from './types.ts';

export const BAY = 128;
export const HALL_FLOOR = 208;
export const mountX = (i: number) => BAY * (i + 1.5);
export const hallWidth = BAY * (BOUTS.length + 2);

export function champions(): AreaDef {
  const cols = hallWidth / 16;
  const rows = 15;
  const door = (x: number): EntityDef => ({
    kind: 'door', x, y: HALL_FLOOR, sprite: 'honour.exit', verb: 'Return', name: 'The Colosseum',
    to: { area: 'colosseum', spawn: 'trophies' },
  });
  return {
    id: 'champions', name: 'Hall of Champions', subtitle: 'Five rings · Twenty-five champions',
    theme: 'interior', outdoor: false, cols, rows,
    tiles: Array.from({ length: rows }, (_, i) => i < 2 || i >= HALL_FLOOR / 16
      ? 'B'.repeat(cols) : 'B' + '.'.repeat(cols - 2) + 'B'),
    spawns: { entry: 96 },
    entities: [door(56), {
      kind: 'lectern', id: 'glory-book', x: 118, y: HALL_FLOOR, sprite: 'honour.book',
      name: 'Champion titles', verb: 'Read',
    }, ...BOUTS.map((b, i): EntityDef => ({
      kind: 'pedestal', id: 'trophy.' + i, name: b.name, verb: 'Inspect', sprite: 'honour.mount',
      x: mountX(i), y: HALL_FLOOR,
    })), door(hallWidth - 56)],
  };
}
