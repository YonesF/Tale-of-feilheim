/**
 * The small lives (T-172): the straw knight of the training yard, the memory that waits in the hall, and what flies
 * over Aurelheim's gardens.
 */
import { Pixmap, type Color } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Pt } from '../lib/figure.ts';
import { p3 } from './rig.ts';
import { A } from './aurelheim-palette.ts';

const S = Math.sin,
  C = Math.cos;
const STRAW = mat('leather', '#33210f #67451f #9c7131 #cda152 #f2d58c'),
  SACK = mat('cloth', '#3b2d2a #6a5645 #9a8566 #c9b68c #efe2ba'),
  WOOD = mat('leather', '#1a1114 #38241e #5d3e2c #87603f #b68a5b'),
  ROPE = mat('leather', '#241812 #4b3424 #7d5d3d #ad8b5c'),
  RUST = mat('metal', '#17131a #33282b #5a4742 #87705c #b8a383 #e8dcb8'),
  RAG = mat('cloth', '#260b12 #54161e #8a2a29 #bd4a37 #e58259'),
  PAINT = mat('flat', ['#a5262b']);

/** A straw knight on a post: 0 standing, 1 knocked forward, 2 swinging back. Someone gave it a helm, someone else a scarf. */
function dummy(n: number): Pixmap {
  const f = new Figure(32, 38, 16, 37);
  const a = [0, 0.13, -0.07][n],
    q = (u: number, v: number): Pt => turn([u, v], a, [0, 0]);
  f.limb([[-7, -0.6, 0.9], [0, -3.4, 1], [7, -0.6, 0.9]], WOOD, { smooth: true, bias: -0.4 });
  f.limb([[0, -0.6, 1.4], p3(q(0, -27), 1.1)], WOOD, { bias: 0.3 });
  f.limb([[-4, -1.6, 0.7], p3(q(-0.4, -7), 0.7)], WOOD, { bias: 0.6 });
  // Arms: a crosspiece, straw stuffed through the sleeves.
  f.limb([p3(q(-10, -19), 0.9), p3(q(10, -19.6), 0.9)], WOOD, { bias: 0.4 });
  for (const s of [-1, 1]) {
    f.limb([p3(q(s * 4, -19.4), 2.2), p3(q(s * 7.6, -19), 1.9)], SACK, { bias: s < 0 ? 0.3 : -0.8 });
    f.limb([p3(q(s * 7.2, -19.4), 0.8), p3(q(s * 7.4, -17.6), 0.8)], ROPE);
    for (let i = 0; i < 3; i++) f.limb([p3(q(s * 8, -19.4 + i * 0.6), 0.7), p3(q(s * (10.4 + (i % 2)), -20 + i * 1.6), 0.3)], STRAW, { bias: i - 1 });
  }
  // A full sack for a body, the target painted on it.
  f.poly([q(-4.6, -21), q(4.4, -21), q(5.6, -15), q(4.8, -9), q(0, -7.4), q(-4.8, -9), q(-5.6, -15)], SACK, { round: 3.6 });
  f.carve([q(-3, -19), q(-3.6, -10)], -1);
  f.limb([p3(q(-5.4, -12), 0.8), p3(q(0, -11), 0.8), p3(q(5.4, -12), 0.8)], ROPE, { smooth: true, bias: 0.4 });
  const ring = (r: number): void => {
    for (let i = 0; i < 14; i++) f.dot(...q(1 + C(i * 0.449) * r, -16 + S(i * 0.449) * r), PAINT, 0);
  };
  ring(2.7);
  f.dot(...q(1, -16), PAINT, 0);
  for (const [u, v] of [[-3.6, -7.6], [-1.4, -6.8], [1.2, -7], [3.6, -7.8]] as const) f.limb([p3(q(u, v - 1), 0.9), p3(q(u * 1.3, v + 2.6), 0.3)], STRAW, { bias: u < 0 ? 0.6 : -0.2 });
  f.limb([p3(q(3.4, -9.4), 0.8), p3(q(4.8, -10.6), 0.3)], STRAW, { bias: 1 });
  // Three old cuts, sewn up again.
  f.carve([q(-4, -14.4), q(-1.8, -13.2)], -2);
  f.dot(...q(-3.4, -13.4), ROPE, 3);
  // Head: a sack under half a helm, a scarf in the wind of the blow.
  f.ball(...q(0.4, -25.6), 3.6, 3.6, SACK, { bias: 0.2 });
  f.wire([q(1, -26), q(2.2, -24.8)], WOOD, 0);
  f.wire([q(2.2, -26), q(1, -24.8)], WOOD, 0);
  f.poly([q(-4, -26), q(-3.6, -29.4), q(0, -31.2), q(3.6, -29.6), q(4.4, -26.6), q(0, -27)], RUST, { round: 2.4, bias: 0.2 });
  f.limb([p3(q(-4.4, -26), 0.7), p3(q(0, -26.8), 0.7), p3(q(4.8, -26.4), 0.6)], RUST, { smooth: true, bias: 1 });
  f.dot(...q(1.8, -29), RUST, 0);
  f.limb([p3(q(-3.2, -22), 1.3), p3(q(0.4, -21.2), 1.4), p3(q(3.4, -22), 1.1)], RAG, { smooth: true });
  f.limb([p3(q(-3, -21.6), 1.1), p3(q(-6 - n, -19 - (n === 1 ? 3 : 0)), 1), p3(q(-7 - n * 1.4, -15.6 - (n === 1 ? 5 : 0)), 0.4)], RAG, { smooth: true, bias: 0.3 });
  if (n === 1) for (const [x, y] of [[9, -13], [11, -16], [-9, -11], [7, -9]] as const) f.dot(x, y, STRAW, 3);
  return f.finish();
}

/** A memory: a small flame with somebody's face in it. */
function wisp(n: number): Pixmap {
  const w = (n / 3) * Math.PI * 2,
    f = new Figure(17, 22, 8, 20);
  const GHOST = mat('flat', ['#5a3f86', '#8a6cc0', '#bfa3e6', '#eadcff', '#fffaf0']);
  f.poly([[-3.6, -5], [-4, -9], [-2.4, -13], [-1 + S(w) * 0.8, -17], [S(w - 1) * 2, -20], [1.4 + S(w) * 0.6, -15], [3.2, -12], [4.2, -8], [3.6, -4], [1.6, -2.4 + S(w) * 0.6], [0, -4], [-1.8, -1.6 - S(w) * 0.6]], GHOST, { round: 0 });
  const img = f.finish({ line: false });
  // Lit from inside: each pixel by its distance to the edge.
  const out = new Pixmap(17, 22),
    ramp = GHOST.c,
    solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 17 && y < 22 && img.data[(y * 17 + x) * 4 + 3] > 0;
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 17; x++) {
      if (!solid(x, y)) continue;
      let d = 0;
      while (d < 3 && solid(x - d - 1, y) && solid(x + d + 1, y) && solid(x, y - d - 1) && solid(x, y + d + 1)) d++;
      out.put(x, y, ramp[Math.min(4, d + (y > 9 && y < 16 ? 1 : 0))]);
    }
  // Two hollows and the line of a jaw: a face only if you wait for it.
  for (const [x, y, k] of [[7, 11, 0], [10, 11, 0], [7, 12, 1], [10, 12, 1], [8, 15, 2], [9, 15, 2], [6, 13, 3], [11, 13, 2]] as const) out.put(x, y, ramp[k]);
  // Sparks that have come loose from it.
  for (const [x, y, k] of [[2, 6, 0], [13, 9, 1], [4, 2, 2]] as const) if ((k + n) % 3) out.put(x, y - ((n + k) % 3), ramp[3]);
  return out;
}

const stamp = (rows: readonly string[], pal: Readonly<Record<string, Color>>): Pixmap => {
  const img = new Pixmap(Math.max(...rows.map((r) => r.length)), rows.length);
  img.ascii([...rows], pal);
  return img;
};
/** A crane far off over the valley: up, level, down, level. */
const BIRD = [
  ['.w........w..', '.sw......ws..', '..sww..www...', '....swwwwwwwo', '...sswwss....', '..ss.........'],
  ['.............', '.............', 'sww.....wwws.', '..swwwwwwwwwo', '...ssswwss...', '..ss.........'],
  ['.............', '.............', '.............', '..swwwwwwwwwo', '..wsswwwsww..', '.ws......sww.'],
  ['.............', '.............', '.sww...wwws..', '..swwwwwwwwwo', '...ssswwss...', '..ss.........'],
] as const;
const FLY = [
  ['Yy.....yY', 'yoy.k.yoy', 'yyoykyoyy', '.yyokoyy.', '.woykyow.', '..w.k.w..', '.........'],
  ['.Yy...yY.', '.yoy.yoy.', '.yyokoyy.', '..yokoy..', '..wokow..', '....k....', '.........'],
  ['...Yy....', '...yoy...', '...yyok..', '....yok..', '...wok...', '...k.....', '.........'],
  ['.........', '.Yy...yY.', '.yoykyoy.', '..yokoy..', '..wokow..', '....k....', '.........'],
] as const;

export function gardenLife(): Record<string, Pixmap[]> {
  return {
    'au.bird': BIRD.map((r) => stamp(r, { w: A.ivory5, s: A.ivory3, o: A.gold3 })),
    'au.butterfly': FLY.map((r) => stamp(r, { Y: A.sun4, y: A.gold5, o: A.blossom1, w: A.blossom3, k: A.wood1 })),
  };
}
export const dummyFrames = (): Pixmap[] => [0, 1, 2].map(dummy);
export const wispFrames = (): Pixmap[] => [0, 1, 2].map(wisp);
