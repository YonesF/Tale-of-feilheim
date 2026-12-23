/**
 * The havens' people on their sheet (T-172): sixteen keepers at their work, the passers-by, a cat and the rooks.
 * Sculpted in scripts/art/townsfolk.ts; keeper-art.ts and street-life.ts cut them out here.
 */

/** Width and height of a keeper's cell, and the pixel in it that stands on the ground. */
export const KEEPER_CELL = [80, 60, 22, 57] as const;
export const KEEPER_POSES = 11;
export const WALK_CELL = [40, 44, 18, 41] as const;
/** Eight pictures of a step and one of standing. */
export const WALK_FRAMES = 9;
export const CAT_CELL = [28, 18, 13, 16] as const;
export const ROOK_CELL = [22, 16, 11, 9] as const;
/** Where the walkers begin on the sheet, then the cat and the rooks beside it. */
export const WALKERS_Y = 16 * KEEPER_CELL[1];
export const SMALL_Y = WALKERS_Y + 8 * WALK_CELL[1];
export const ROOK_X = 8 * CAT_CELL[0];

let sheet: HTMLImageElement | null = null;
export function setTownsfolk(image: HTMLImageElement): void {
  sheet = image;
}

/** Puts one picture's ground pixel at (x, y) of the canvas, mirrored to face left. */
export function drawTownsfolk(g: CanvasRenderingContext2D, sx: number, sy: number, [w, h, ox, oy]: readonly [number, number, number, number], x: number, y: number, left = false): void {
  if (!sheet) return;
  const X = Math.round(x),
    Y = Math.round(y) - oy;
  if (!left) {
    g.drawImage(sheet, sx, sy, w, h, X - ox, Y, w, h);
    return;
  }
  g.save();
  g.translate(X, 0);
  g.scale(-1, 1);
  g.drawImage(sheet, sx, sy, w, h, -ox, Y, w, h);
  g.restore();
}

/** Where a pair of feet meets the ground. */
export function groundShadow(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const X = Math.round(x),
    Y = Math.round(y);
  g.fillStyle = 'rgba(8, 6, 16, .34)';
  g.fillRect(X - r, Y, r * 2 + 1, 1);
  g.fillRect(X - r + 2, Y - 1, r * 2 - 3, 3);
}
