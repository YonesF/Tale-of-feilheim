/**
 * Maera and her choir on their sheet (T-172), sculpted in scripts/art/singers.ts and cut out by fen-art.ts.
 * Each row of a kind is one body: Maera has a second for when the bell has cracked.
 */
export type SingerRow = 'maera' | 'cracked' | 'cantor' | 'skiff' | 'vent';
interface Place {
  /** The top of the row, the cell, and the pixel in it that stands on the ground. */
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  /** The first picture of each pose, and how many it has. */
  poses: Readonly<Record<string, readonly [number, number]>>;
}
const maera = { w: 116, h: 92, ox: 58, oy: 85, poses: { idle: [0, 6], raise: [6, 3], spread: [9, 2], strike: [11, 2], rest: [13, 2], dirge: [15, 2], fall: [17, 3] } } as const;
export const SINGER_ART: Readonly<Record<SingerRow, Place>> = {
  maera: { y: 0, ...maera },
  cracked: { y: 184, ...maera },
  cantor: { y: 368, w: 48, h: 52, ox: 22, oy: 46, poses: { idle: [0, 4], raise: [4, 3], strike: [7, 2], rest: [9, 2], fall: [11, 2] } },
  skiff: { y: 420, w: 92, h: 60, ox: 44, oy: 53, poses: { idle: [0, 4], move: [4, 8], aim: [12, 2], rush: [14, 2], wind: [16, 2], sweep: [18, 3], rest: [21, 2], fall: [23, 2] } },
  vent: { y: 600, w: 40, h: 28, ox: 20, oy: 23, poses: { idle: [0, 2], raise: [2, 3], strike: [5, 1] } },
};
/** The widest a row may be; the pictures of a kind go on below when they pass it. */
export const SINGER_WIDTH = 1160;
export const SINGER_HEIGHT = 628;
export const singerCell = (at: Place, n: number): readonly [number, number] => {
  const per = Math.floor(SINGER_WIDTH / at.w);
  return [(n % per) * at.w, at.y + Math.floor(n / per) * at.h];
};
