/** Platformer physics: AABB vs tile grid with one-way planks and step-up. */
export { PHYS } from '../data/player.ts';

export const Cell = { Air: 0, Solid: 1, OneWay: 2 } as const;
export type Cell = (typeof Cell)[keyof typeof Cell];

export interface TileMap {
  cols: number;
  rows: number;
  size: number;
  cell(col: number, row: number): Cell;
}

export interface Body {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
  vx: number;
  vy: number;
  grounded: boolean;
}

function solidAt(map: TileMap, x: number, y: number): boolean {
  const col = Math.floor(x / map.size);
  const row = Math.floor(y / map.size);
  if (col < 0 || col >= map.cols) return true;
  if (row < 0) return false;
  if (row >= map.rows) return true;
  return map.cell(col, row) === Cell.Solid;
}

function boxHitsSolid(map: TileMap, x: number, y: number, w: number, h: number): boolean {
  const s = map.size;
  for (let yy = y; yy < y + h; yy += s) {
    if (solidAt(map, x, yy) || solidAt(map, x + w - 0.01, yy)) return true;
  }
  if (solidAt(map, x, y + h - 0.01) || solidAt(map, x + w - 0.01, y + h - 0.01)) return true;
  for (let xx = x; xx < x + w; xx += s) if (solidAt(map, xx, y) || solidAt(map, xx, y + h - 0.01)) return true;
  return false;
}

/** Slip past a shallow ceiling lip only if the whole swept body fits beside it.
 * Other actors and forced knockback use the strict vertical collision. */
function clearLip(b: Body, ny: number, map: TileMap, allowance: number): boolean {
  for (let dx = 1; dx <= allowance; dx++) {
    for (const side of [-1, 1]) {
      const x = b.x + side * dx;
      if (boxHitsSolid(map, x, ny, b.w, b.h + b.y - ny)) continue;
      b.x = x;
      return true;
    }
  }
  return false;
}

/** Moves a body and resolves collisions. Returns true when it just landed. */
export function moveBody(b: Body, dt: number, map: TileMap, cornerAssist = 0): boolean {
  const s = map.size;
  const wasGrounded = b.grounded;

  // Horizontal
  if (b.vx !== 0) {
    const nx = b.x + b.vx * dt;
    if (boxHitsSolid(map, nx, b.y, b.w, b.h)) {
      // Step up ledges of up to one tile when walking on the ground.
      const stepped = b.grounded && !boxHitsSolid(map, nx, b.y - s - 0.5, b.w, b.h);
      if (stepped) {
        const top = Math.floor((b.y + b.h - 0.01) / s) * s;
        b.y = top - b.h - 0.01;
        if (boxHitsSolid(map, nx, b.y, b.w, b.h)) b.y -= s;
        b.x = nx;
      } else {
        if (b.vx > 0) b.x = Math.floor((nx + b.w) / s) * s - b.w - 0.01;
        else b.x = Math.ceil(nx / s) * s + 0.01;
        b.vx = 0;
      }
    } else b.x = nx;
  }

  // Vertical
  const prevBottom = b.y + b.h;
  const ny = b.y + b.vy * dt;
  b.grounded = false;
  if (b.vy > 0) {
    const bottom = ny + b.h;
    const row = Math.floor(bottom / s);
    let landed = false;
    for (const x of [b.x + 0.25, b.x + b.w - 0.25]) {
      const col = Math.floor(x / s);
      const c = col < 0 || col >= map.cols ? Cell.Solid : row >= map.rows ? Cell.Solid : row < 0 ? Cell.Air : map.cell(col, row);
      if (c === Cell.Solid || (c === Cell.OneWay && prevBottom <= row * s + 0.5)) landed = true;
    }
    if (landed) {
      b.y = row * s - b.h;
      b.vy = 0;
      b.grounded = true;
    } else b.y = ny;
  } else if (b.vy < 0) {
    if (boxHitsSolid(map, b.x, ny, b.w, 1) && !clearLip(b, ny, map, cornerAssist)) {
      b.y = Math.ceil(ny / s) * s;
      b.vy = 0;
    } else b.y = ny;
  } else {
    // Resting: check there is still ground beneath.
    const row = Math.floor((b.y + b.h + 0.5) / s);
    for (const x of [b.x + 0.25, b.x + b.w - 0.25]) {
      const col = Math.floor(x / s);
      const c = col < 0 || col >= map.cols || row >= map.rows ? Cell.Solid : map.cell(col, row);
      // A plank holds only feet that stand on its top, as when landing: not feet that a dash carries through it (BUG-039).
      if (c === Cell.Solid || (c === Cell.OneWay && b.y + b.h <= row * s + 0.5)) b.grounded = true;
    }
  }
  return b.grounded && !wasGrounded;
}
