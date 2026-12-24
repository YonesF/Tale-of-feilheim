/** Every object of the Hearthwild by name: which carving it is, at what size and in which frame (T-176). */
import type { Obj } from '../../../src/game/hearth/data/objects.ts';
import type { Pixmap } from '../../lib/pixmap.ts';
import { Bench } from './bench.ts';
import { HOME } from './home.ts';
import { SETS, STYLES, type MatId } from './sets.ts';
import { CROP_ART, FOUND, PLANTS, SPROUT, TREES } from './wild.ts';
import { WORKS } from './works.ts';
import { MORE } from './more.ts';

export type Paint = (b: Bench, f: number) => void;
export interface Carved { img: Pixmap; ox: number; oy: number }
const PAINTS: Record<string, Paint> = { ...WORKS, ...MORE, ...HOME, ...FOUND, ...PLANTS, ...TREES, sprout: SPROUT, crop: (b, f) => CROP_ART.emberwheat!(b, f) };
export const seedOf = (id: string): number => { let h = 7; for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return (h % 9973) + 1; };
/** Things that stand about in numbers are cut three ways. */
export const CUTS = 3;
export const cutsOf = (o: Obj): number => (o.frames === 1 && (o.id in TREES || o.id in PLANTS || o.id === 'urn' || o.id === 'sprout') ? CUTS : 1);

export function painterOf(o: Obj): Paint {
  const own = PAINTS[o.id];
  if (own) return own;
  const [mat, part] = [o.id.slice(0, o.id.lastIndexOf('-')), o.id.slice(o.id.lastIndexOf('-') + 1)];
  const st = STYLES[mat as MatId];
  const set = SETS[part];
  if (st && set) return (b, f) => set(b, st, f);
  throw new Error(`Nobody has carved ${o.id}`);
}
/** One picture of an object: `ox, oy` is where the upper left corner of its cells lies in it. */
export function carveObject(o: Obj, f = 0, S = 1): Carved {
  const tree = o.id in TREES;
  const b = tree ? new Bench(16, 80, S, 58, seedOf(o.id) + f * 17, 56) : new Bench(o.w * 16, o.h * 16, S, 12, seedOf(o.id) + (cutsOf(o) > 1 ? f * 17 : 0));
  // A tree of four cells stands as deep as one of five.
  painterOf(o)(b, f);
  const p = b.finish(tree ? { base: 0.46, gain: 0.44, cast: 0.22 } : {});
  return tree ? { ...p, oy: p.oy + (80 - o.h * 16) * S } : p;
}
export function carveCrop(id: string, stage: number, S = 1): Carved {
  const b = new Bench(16, 32, S, 10, seedOf(id) + stage);
  CROP_ART[id]!(b, stage);
  const p = b.finish();
  return { ...p, oy: p.oy + 16 * S };
}
export const CROPS_CARVED = Object.keys(CROP_ART);
