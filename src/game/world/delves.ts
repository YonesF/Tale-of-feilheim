/**
 * The delves (T-142): joins a delve's rooms into an area, each floor meeting the next, and furnishes it. Which rooms,
 * which foes and what it pays are in data/delves.ts. Pure and deterministic.
 */
import { delve, isDelve, ROOMS, type DelveId } from '../data/delves.ts';
import { Grid } from './paint.ts';
import { lay } from './stamps.ts';
import type { AreaDef, EntityDef } from './types.ts';

const T = 16;
/** Solid stone above the highest room and below the lowest, and the length of the neck between two (tiles). */
const ROOF = 4;
const BED = 4;
const NECK = 4;

export function buildDelve(id: DelveId): AreaDef {
  const d = delve(id);
  // Lay the rooms out on an endless sheet first: where each starts, with the floors joined.
  let c = 2;
  let floor = 0;
  const at = d.rooms.map((name) => {
    const room = ROOMS[name];
    const r0 = floor - room.in;
    floor = r0 + room.out;
    const c0 = c;
    c += room.rows[0].length + NECK;
    return { name, room, c0, r0 };
  });
  const high = Math.min(...at.map((p) => p.r0)) - ROOF;
  const rows = Math.max(...at.map((p) => p.r0 + p.room.rows.length)) - high + BED;
  const cols = c - NECK + 2;
  const g = new Grid(cols, rows, '#');
  const entities: EntityDef[] = [];
  let lights = 0;
  let chests = 0;
  let wardens = 0;
  const kept = d.warden.split(' ').filter(Boolean);
  let far = 0;
  let farRow = 0;
  let entry = 0;
  let entryRow = 0;
  at.forEach(({ name, room, c0, r0 }, i) => {
    const y0 = r0 - high;
    for (const p of lay(g, room.rows, c0, y0)) {
      const spot = { x: p.x, y: p.y };
      switch (p.what) {
        case 'c':
          if (name === 'vault') entities.push({ kind: 'chest', ...spot, id: `delve-${id}-vault`, verb: 'Open the vault', souls: d.reward, glow: [60, 0.9] });
          else entities.push({ kind: 'chest', ...spot, id: `delve-${id}-${chests++}`, verb: 'Open', souls: d.chest, glow: [26, 0.5] });
          break;
        case 'f':
        case 'F': {
          const foe = p.what === 'F' ? d.heavy : d.light[lights++ % d.light.length];
          entities.push({ kind: 'foe', foe, x: p.x, y: p.y - (foe === 'imp' ? T : 0) });
          break;
        }
        case 'W':
          if (kept[wardens]) entities.push({ kind: 'foe', foe: kept[wardens], ...spot, id: `warden.${wardens}` });
          wardens++;
          break;
        case 'u':
          entities.push({ kind: 'urn', ...spot, sprite: 'prop.urn' });
          break;
        case 'T':
          entities.push({ kind: 'torch', ...spot });
          break;
        case 'A':
          entities.push({ kind: 'blade', sprite: 'prop.blade', ...spot, len: p.len, amp: 0.62, period: 2.4, offset: (p.c % 7) / 7 });
          break;
        case 'D':
          entry = p.c;
          entryRow = p.r;
          entities.push({ kind: 'door', ...spot, sprite: 'prop.door', verb: 'Back to the road', to: { area: 'wilds', spawn: d.secret ? `secret.${id}` : `mouth.${id}` }, glow: [40, 0.6] });
          entities.push({ kind: 'tablet', x: p.x + 5 * T, y: p.y, sprite: 'prop.tablet', name: d.name, verb: 'Read', lines: [...d.lore] });
          break;
        case 'X':
          far = p.c;
          farRow = p.r;
          entities.push({ kind: 'door', ...spot, id: 'far', sprite: 'prop.door', verb: d.secret ? 'Back to the road' : 'Up to the road', to: { area: 'wilds', spawn: d.secret ? `secret.${id}` : `exit.${id}` }, glow: [48, 0.8] });
          break;
      }
    }
    // The neck to the next room: three tiles high, so a jump never meets its lintel.
    if (i < at.length - 1) {
      const f = y0 + room.out;
      const end = c0 + room.rows[0].length;
      g.fill(end - 2, end + NECK + 1, f - 3, f - 1, '.');
    }
  });
  return {
    id,
    name: d.name,
    subtitle: d.subtitle,
    cols,
    rows,
    tiles: g.toRows(),
    outdoor: false,
    theme: 'crypt',
    dark: d.dark,
    entities,
    spawns: { entry: (entry + 1) * T + T / 2, far: (far - 1) * T + T / 2 },
    spawnRows: { entry: entryRow - 1, far: farRow - 1 },
  };
}

/** The column on the East Road a delve is entered from, for the map. */
export function delveColumn(wilds: AreaDef | undefined, id: string): number | null {
  if (!isDelve(id) || !wilds) return null;
  const x = wilds.spawns[`mouth.${id}`] ?? wilds.spawns[`secret.${id}`];
  return x === undefined ? null : x / T;
}
