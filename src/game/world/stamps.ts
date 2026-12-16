/**
 * Handmade pieces (T-142): rooms and ruins drawn as text, set into a painted grid. The East Road's ruins and its
 * dungeons are made of them, so a place to climb is designed once, checked once (tests/delves.test.ts walks them with
 * the wanderer's own jump) and can stand in many lands.
 *
 * Legend. Tiles: ' ' leaves what is there, '.' air, 'B' masonry, '#' the area's own stone, '=' a ledge to jump up
 * through, 'C' a slab that crumbles, '^' spikes, 't' spikes that rise and fall, 'I' false stone that can be walked
 * through. Things (each stands in air): 'c' chest, 'f' light foe, 'F' heavy foe, 'W' warden, 'u' urn, 'T' torch,
 * 'A' swinging blade (its length is measured to the floor), 'D' door, 'X' far door, 'S' cursed stone, 'P' a relic of the
 * place (decor). Pure: no DOM, no rng.
 */
import type { Grid } from './paint.ts';

const T = 16;
const THINGS = 'cfFWuTADXSP';

/** What a piece asks for at a tile: the caller decides which chest, which foe. */
export interface Placed {
  what: string;
  c: number;
  r: number;
  /** Feet, in pixels. A hanging blade's pivot. */
  x: number;
  y: number;
  /** A blade's length (px). */
  len?: number;
}

/** Lays `piece` with its top left at (c0, r0) and says what stands in it, west to east. */
export function lay(g: Grid, piece: readonly string[], c0: number, r0: number): Placed[] {
  const out: Placed[] = [];
  piece.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === ' ') continue;
      const c = c0 + i;
      const r = r0 + j;
      if (!THINGS.includes(ch)) {
        g.set(c, r, ch);
        continue;
      }
      g.set(c, r, '.');
      out.push({ what: ch, c, r, x: c * T + T / 2, y: (r + 1) * T });
    }
  });
  for (const p of out)
    if (p.what === 'A') {
      let floor = p.r + 1;
      while (floor < g.rows && '.t'.includes(g.at(p.c, floor))) floor++;
      p.y = p.r * T;
      // The head hangs 8 px past the chain, and clears the floor by a few.
      p.len = (floor - p.r) * T - 18;
    }
  return out.sort((a, b) => a.c - b.c || a.r - b.r);
}

/** The same piece seen from the other side. */
export const mirrored = (piece: readonly string[]): string[] => piece.map((row) => [...row].reverse().join(''));
