/**
 * Digging and placing rules (T-055, D-048): which tiles yield to the pick and what they drop, where a block may be
 * placed, how far the hand reaches, and the edge mask that autotiles dug and built ground. Only an area marked
 * `editable` can be changed at all; in it, ward stone and every tile not listed here refuse the pick (R-E3).
 * Pure and Node-safe: tiles in, answers out.
 */
import { ITEMS, type ItemId } from './craft.ts';

/**
 * The tiles the pick breaks: what each drops, how long it takes to break (s), and how hard it is: a pick breaks
 * ground no harder than its power (T-065; the Undercroft's veins come with T-059/T-060).
 */
export const DIGGABLE: Readonly<Record<string, { readonly drops: ItemId; readonly time: number; readonly hard: number }>> = Object.freeze({
  d: { drops: 'soil', time: 0.3, hard: 1 },
  r: { drops: 'stone', time: 0.6, hard: 1 },
  p: { drops: 'plank', time: 0.15, hard: 1 },
  // The Undercroft's ground (T-059, T-063): roots in the soil give sticks; bone and copper yield to the stone pick,
  // iron to copper, silver to iron, emberstone to silver.
  o: { drops: 'stick', time: 0.35, hard: 1 },
  k: { drops: 'bone-raw', time: 0.7, hard: 2 },
  u: { drops: 'copper-raw', time: 0.8, hard: 2 },
  i: { drops: 'iron-raw', time: 1.0, hard: 4 },
  v: { drops: 'silver-raw', time: 1.2, hard: 5 },
  e: { drops: 'ember-raw', time: 1.4, hard: 6 },
  // What the wanderer builds comes back to any pick (R-E2): blocks, bricks and the stations.
  h: { drops: 'timber-block', time: 0.3, hard: 1 },
  s: { drops: 'stone-brick', time: 0.6, hard: 1 },
  j: { drops: 'bone-brick', time: 0.6, hard: 1 },
  c: { drops: 'copper-brick', time: 0.7, hard: 1 },
  x: { drops: 'iron-brick', time: 0.8, hard: 1 },
  y: { drops: 'silver-brick', time: 0.9, hard: 1 },
  z: { drops: 'ember-brick', time: 1.0, hard: 1 },
  n: { drops: 'timber-station', time: 0.4, hard: 1 },
  f: { drops: 'stone-station', time: 0.6, hard: 1 },
  a: { drops: 'copper-station', time: 0.8, hard: 1 },
  // Forage set into the ground (T-068, D-053): a twig and a half-sunk stone, broken by any hand, a pick or none.
  q: { drops: 'stick', time: 0.2, hard: 0 },
  b: { drops: 'stone', time: 0.25, hard: 0 },
  // The kingdom's ground, where an area may be dug (the Wildlands, T-069): it gives soil.
  '#': { drops: 'soil', time: 0.3, hard: 1 },
});

/** Forage set into the ground (T-068): open tiles standing on the ground below, broken by hand into an item. */
export const LOOSE = 'qb';

/** Whether tile `ch` is forage set into the ground. */
export const isLoose = (ch: string | undefined): boolean => ch !== undefined && ch.length === 1 && LOOSE.includes(ch);

/** The stations (T-063): standing tiles, open to walk through, that let the bag make their recipes nearby. */
export const STATIONS: Readonly<Record<string, 'workbench' | 'furnace' | 'anvil'>> = Object.freeze({ n: 'workbench', f: 'furnace', a: 'anvil' });

/**
 * How long a pick of `power` takes on a tile: a stronger pick than the stone one digs faster, a quarter quicker for
 * each step above the stone pick and the ground's hardness (T-063), so better picks pay off on old ground too.
 */
export function digTime(info: { readonly time: number; readonly hard: number }, power: number): number {
  return info.time / (1 + 0.25 * Math.max(0, power - Math.max(2, info.hard)));
}

/** The stations within the hand's reach of a body centred at (cx, cy) px. */
export function stationsNear(tiles: readonly string[], cx: number, cy: number, tile: number): Set<'workbench' | 'furnace' | 'anvil'> {
  const out = new Set<'workbench' | 'furnace' | 'anvil'>();
  const pc = Math.floor(cx / tile);
  const pr = Math.floor(cy / tile);
  for (let r = pr - REACH.rows; r <= pr + REACH.rows; r++)
    for (let c = pc - REACH.cols; c <= pc + REACH.cols; c++) {
      const s = STATIONS[at(tiles, c, r)];
      if (s) out.add(s);
    }
  return out;
}

/** The tiles an item places (stone, soil, plank, ...), read from the items. */
export const PLACEABLE: readonly string[] = Object.freeze(
  [...new Set(Object.values(ITEMS).flatMap((i) => (i.places ? [i.places] : [])))],
);

/**
 * Whether a saved edit may turn tile `was` (as the area was built) into `now` (T-056): only ground the pick breaks,
 * or open air ('.', never warded air ':'), may change, and only into air or a tile an item places. A stale or
 * hand-edited save can therefore never open ward stone or fill the warded landing.
 */
export function editAllowed(was: string, now: string): boolean {
  if (was === now) return false;
  if (!(was in DIGGABLE) && was !== '.') return false;
  return now === '.' || PLACEABLE.includes(now);
}

/** Tiles that count as solid ground for an edge and for a new block's footing. */
export const GROUND = 'drwokuivehsjcxyz#B';

/** How far the hand reaches, in tiles from the tile at the wanderer's centre. */
export const REACH = { cols: 5, rows: 4 } as const;

export interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
}

const at = (tiles: readonly string[], c: number, r: number): string => tiles[r]?.[c] ?? '';

/** The tile under the pixel (x, y). */
export function tileAt(x: number, y: number, tile: number): { c: number; r: number } {
  return { c: Math.floor(x / tile), r: Math.floor(y / tile) };
}

/** Whether tile (c, r) is within reach of a body centred at (cx, cy) px. */
export function inReach(c: number, r: number, cx: number, cy: number, tile: number): boolean {
  const pc = Math.floor(cx / tile);
  const pr = Math.floor(cy / tile);
  return Math.abs(c - pc) <= REACH.cols && Math.abs(r - pr) <= REACH.rows;
}

/**
 * What a pick of `power` does to tile (c, r): null if it refuses (ward stone, air, anything the area's story needs,
 * or ground harder than the pick).
 */
export function digInfo(tiles: readonly string[], c: number, r: number, power = Infinity): { drops: ItemId; time: number; hard: number } | null {
  const d = DIGGABLE[at(tiles, c, r)];
  return d && d.hard <= power ? d : null;
}

/**
 * Whether a block can go on tile (c, r): the tile is air inside the area, it leans on ground or a plank beside,
 * above or below it, and it would trap no body (R-C6).
 */
export function canPlace(tiles: readonly string[], c: number, r: number, tile: number, bodies: readonly Body[], ch = ''): boolean {
  if (r < 0 || r >= tiles.length || c < 0 || c >= tiles[r].length) return false;
  if (at(tiles, c, r) !== '.') return false;
  // '' is outside the area: the area's edge is no footing.
  const footing = (n: string) => n !== '' && (GROUND.includes(n) || n === 'p');
  // A station stands on the ground under it, and nothing is built on top of one (it is open to walk through).
  if (ch in STATIONS) return footing(at(tiles, c, r + 1));
  if (at(tiles, c, r + 1) in STATIONS) return false;
  const leans = [at(tiles, c - 1, r), at(tiles, c + 1, r), at(tiles, c, r - 1), at(tiles, c, r + 1)].some(footing);
  if (!leans) return false;
  const x = c * tile;
  const y = r * tile;
  return !bodies.some((b) => b.x < x + tile && b.x + b.w > x && b.y < y + tile && b.y + b.h > y);
}

/** Writes `ch` into tile (c, r) of a row-string map. */
export function setTile(tiles: string[], c: number, r: number, ch: string): void {
  const row = tiles[r];
  tiles[r] = row.slice(0, c) + ch + row.slice(c + 1);
}

/** Which sides of ground tile (c, r) are open to air (bits: 1 top, 2 right, 4 bottom, 8 left); the edges to draw. */
export function edgeMask(tiles: readonly string[], c: number, r: number): number {
  const open = (n: string) => n !== '' && !GROUND.includes(n);
  let m = 0;
  if (open(at(tiles, c, r - 1))) m |= 1;
  if (open(at(tiles, c + 1, r))) m |= 2;
  if (open(at(tiles, c, r + 1))) m |= 4;
  if (open(at(tiles, c - 1, r))) m |= 8;
  return m;
}
