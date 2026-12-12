/**
 * The Old Well (T-055, D-048): the first dig site, under Feilheim's square. A warded landing at the foot of the
 * well's shaft, a cave of soil around it with dry roots and loose stones to gather, rock below, and a sealed
 * chamber of the Ember Order deep in the rock that only a pick reaches. It is the first cut of the Undercroft,
 * which the proving ground (T-060) grows.
 *
 * Since T-059 the game no longer builds this map: the Undercroft (`undercroft.ts`) is the area `well` and keeps
 * this landing, passage, root cave and sealed chamber inside it. This 64 × 48 map stays as the T-055/T-056 tests'
 * small dig site (`tests/edits.test.ts`). Tile legend (in addition to areas.ts):
 *   d  soil     r  rock     w  ward stone (never yields)     p  a placed plank (one-way)
 *   :  warded air: open like '.', but nothing can be placed in it (T-056), so the way from the rope to the root
 *      cave can never be walled off before there is a pick (R-E2)
 */
import type { AreaDef, EntityDef, ForageDef } from './types.ts';

const T = 16;
const COLS = 64;
const ROWS = 48;

/** A fixed hash of a tile, so the site is the same for every player. */
const hash = (c: number, r: number) => {
  let h = (c * 374761393 + r * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function well(): AreaDef {
  const g: string[][] = Array.from({ length: ROWS }, (_, r) =>
    Array.from({ length: COLS }, (_, c) => {
      // Soil above, rock below, mixed across rows 20–27.
      const rockShare = Math.min(1, Math.max(0, (r - 20) / 8));
      return hash(c, r) < rockShare ? 'r' : 'd';
    }),
  );
  const fill = (c0: number, c1: number, r0: number, r1: number, ch: string) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g[r][c] = ch;
  };
  const blob = (cx: number, cy: number, rx: number, ry: number) => {
    for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++)
      for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
        const d = ((c - cx) / rx) ** 2 + ((r - cy) / ry) ** 2;
        if (d <= 1 - hash(c, r) * 0.25 && r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1) g[r][c] = '.';
      }
  };

  // The landing: the shaft comes down at columns 7–9 into a warded room whose floor always holds the rope.
  fill(6, 10, 0, 5, 'w');
  fill(7, 9, 0, 5, ':');
  fill(3, 16, 6, 10, ':');
  fill(2, 17, 11, 11, 'w');
  // A low passage east, one step down, into the root cave: walkable both ways before there is a pick.
  fill(17, 27, 8, 11, ':');
  fill(17, 27, 12, 12, 'd');
  fill(28, 41, 7, 12, '.');
  fill(28, 41, 13, 13, 'd');
  // Rock pockets and soil caves to break into once there is a pick.
  blob(52, 10, 6, 3);
  blob(14, 22, 5, 2.5);
  blob(34, 27, 7, 3);
  blob(54, 31, 4, 3);
  blob(20, 38, 6, 2.5);
  // The Ember Order's sealed chamber: ward stone walls with one soft seam of rock to cut through on its west side.
  fill(40, 54, 35, 43, 'w');
  fill(41, 53, 36, 42, '.');
  fill(40, 40, 39, 42, 'r');
  // The frame: the area's edges never yield, so nothing is dug out of the world.
  fill(0, 0, 0, ROWS - 1, 'w');
  fill(COLS - 1, COLS - 1, 0, ROWS - 1, 'w');
  fill(0, COLS - 1, ROWS - 1, ROWS - 1, 'w');
  for (let c = 0; c < COLS; c++) if (c < 6 || c > 10) g[0][c] = 'w';

  const px = (c: number) => c * T + T / 2;
  const feet = (r: number) => r * T;
  const entities: EntityDef[] = [
    { kind: 'trigger', x: px(8), y: feet(11), title: 'The Old Well', subtitle: 'Gather, craft, dig' },
    { kind: 'door', x: px(8), y: feet(11), sprite: 'dig.rope', to: { area: 'kingdom', spawn: 'well' }, verb: 'Climb up' },
    {
      kind: 'sign',
      x: px(13),
      y: feet(11),
      sprite: 'prop.signpost',
      name: 'Scratched stone',
      verb: 'Read',
      lines: [
        'Whoever dug this well found the old stone first. The marked blocks do not break; leave them be.',
        'Sticks from the dry roots, stones from the floor: three of each make a pick. Open your bag with {bag} to make it, then hold {use} on the soil.',
      ],
    },
    {
      kind: 'tablet',
      x: px(47),
      y: feet(43),
      sprite: 'prop.tablet',
      name: 'Ember Order seal',
      verb: 'Read',
      lines: [
        'We sealed the soft ways under the town so nothing would climb them. The gate is deeper still.',
        'If you have cut your way in here, you have the patience the Order wanted. Keep going down.',
      ],
    },
    { kind: 'urn', x: px(44), y: feet(43), sprite: 'prop.urn' },
    { kind: 'urn', x: px(51), y: feet(43), sprite: 'prop.urn' },
  ];
  const forage: ForageDef[] = [
    { item: 'stick', x: px(4), y: feet(11) },
    { item: 'stone', x: px(15), y: feet(11) },
    { item: 'stick', x: px(22), y: feet(12) },
    { item: 'stone', x: px(26), y: feet(12) },
    { item: 'stick', x: px(31), y: feet(13) },
    { item: 'stick', x: px(36), y: feet(13) },
    { item: 'stone', x: px(39), y: feet(13) },
    { item: 'stone', x: px(33), y: feet(13) },
    { item: 'stick', x: px(46), y: feet(43) },
    { item: 'stick', x: px(49), y: feet(43) },
  ];
  return {
    id: 'well',
    name: 'The Old Well',
    subtitle: 'Under Feilheim',
    cols: COLS,
    rows: ROWS,
    tiles: g.map((r) => r.join('')),
    outdoor: false,
    theme: 'cave',
    dark: 0.62,
    editable: true,
    entities,
    forage,
    spawns: { entry: px(8) },
    spawnRows: { entry: 6 },
  };
}
