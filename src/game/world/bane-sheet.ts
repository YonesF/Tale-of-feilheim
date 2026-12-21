// Written by scripts/bake-banes.mjs from scripts/banes/*.mjs (T-165), with world/banes.png. Do not edit: change the
// effects and bake again.

/** An animation of world/banes.png: frames a second, whether it loops, and each frame as [sx, sy, w, h, ox, oy]: where it lies in the sheet, and where its pivot falls inside it. */
export interface BaneAnim {
  fps: number;
  loop: boolean;
  frames: readonly (readonly [number, number, number, number, number, number])[];
}

export const BANE_SHEET: Readonly<Record<string, BaneAnim>> = {

};
