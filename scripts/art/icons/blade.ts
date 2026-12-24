/**
 * Edges and hafts the weapons share (T-175). A material is known by the edge it takes: stone is knapped, bone keeps its
 * teeth, copper is cast in a leaf, emberforged steel runs like a flame, obsidian is set in a saw of splinters.
 */
import { of, type Item, type RampId } from './core.ts';
import { noise, type Icon, type M, type Pt } from './sculpt.ts';

/** The way from the lower left to the upper right, where every long thing lies: `s` along it, `t` across, down to the right. */
export const D = (s: number, t = 0): Pt => [2.7 + (s + t) * Math.SQRT1_2, 21.3 + (t - s) * Math.SQRT1_2];
/** Its length from corner to corner. */
export const LONG = 27;

const tri = (x: number) => 1 - Math.abs(((x % 1) + 1) % 1 * 2 - 1);
const point = (t: number, from: number, pow = 1) => (t < from ? 1 : Math.max(0, 1 - (t - from) / (1 - from)) ** pow);

/** How far a blade of this material reaches to its left and right, `w` at its middle. */
export function edge(r: RampId, w: number): (t: number) => Pt {
  switch (r) {
    case 'timber': return (t) => { const k = w * 0.95 * point(t, 0.86, 0.5); return [k, k]; };
    case 'stone': return (t) => { const k = w * 1.1 * point(t, 0.66, 0.8); return [k * (0.86 + 0.3 * noise(t * 9, 1)), k * (0.8 + 0.42 * noise(t * 8, 5))]; };
    case 'bone': return (t) => { const k = w * point(t, 0.5, 0.75); return [k * 0.72, k * (0.95 + (t > 0.12 && t < 0.8 ? 0.42 * tri(t * 6) : 0))]; };
    case 'copper': return (t) => { const k = w * (0.68 + 0.52 * Math.sin(Math.PI * Math.min(1, t * 1.12) ** 1.5)) * point(t, 0.7, 0.62); return [k, k]; };
    case 'silver': return (t) => { const k = w * (0.92 - 0.3 * t) * point(t, 0.86); return [k, k]; };
    case 'ember': return (t) => { const k = w * 1.02 * point(t, 0.76), a = 0.34 * w * Math.sin(t * 19) * (1 - t * 0.6); return [Math.max(0, k + a), Math.max(0, k - a)]; };
    case 'gilded': return (t) => { const k = w * (0.8 + 0.42 * t) * point(t, 0.78, 0.9); return [k, k]; };
    case 'crimson': return (t) => [w * (t < 0.42 ? 1.12 : 0.78) * point(t, 0.72), w * (t < 0.6 ? 0.8 : 1.08) * point(t, 0.6)];
    case 'basalt': return (t) => [w * 1.16 * point(t, 0.93, 0.6), w * (1.2 + 0.14 * t) * point(t, 0.8, 0.45)];
    case 'obsidian': return (t) => { const k = w * point(t, 0.84), a = 0.6 * tri(t * 6.5); return [k * (0.62 + a), k * (0.62 + a)]; };
    case 'gatesteel': return (t) => { const k = w * (t < 0.12 ? 0.86 : 1.16) * point(t, 0.76); return [k, k]; };
    default: return (t) => { const k = w * (1 - 0.14 * t) * point(t, 0.8); return [k, k]; };
  }
}
/** Which blades have a channel down the middle. */
const FULLER: Partial<Record<RampId, number>> = { iron: 0.45, silver: 0.4, gilded: 0.5, gatesteel: 0.62, basalt: 0.5 };

/** A blade in its material's own shape from `a` to `b`, with its marks. */
export function blade(k: Icon, a: Pt, b: Pt, w: number, o: Item, m: M = o.p): void {
  k.blade(a, b, edge(m.r, w), m, { fuller: w > 1.4 ? FULLER[m.r] : 0 });
  const at = (t: number, s = 0): Pt => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * s, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * s]; };
  if (m.r === 'gatesteel' && w > 1.4) k.runes(at(0.14), at(0.68), k.big ? 6 : 4, of('glass', 'ice'), 6);
  if (m.r === 'timber' && w > 1.4) k.carve([at(0.3, 0.4), at(0.62, 0.2)], -1);
  if (m.r === 'stone' && w > 1.4) { k.carve([at(0.25, -1.2), at(0.34, 0.3)], -1); k.carve([at(0.5, 1.4), at(0.58, -0.2)], -1); }
}

/** A haft between two points, bound with leather where the hand goes and shod in metal on the better ones. */
export function haft(k: Icon, from: number, to: number, o: Item, { r = 0.95, m = of('timber'), wrap = [2, 6] as Pt, cap = true } = {}): void {
  k.tube([[...D(from), r] as const, [...D(to), r] as const], m);
  if (wrap[1] > wrap[0]) {
    k.tube([[...D(wrap[0]), r + 0.12] as const, [...D(wrap[1]), r + 0.12] as const], of('leather'), { b: -0.3 });
    for (let s = wrap[0] + 1; s < wrap[1]; s += k.big ? 1 : 1.5) k.carve([D(s - 0.4, -r), D(s + 0.4, r)], -1.2, 0);
  }
  if (cap) k.ball(...D(from - 0.1), r + 0.35, r + 0.35, o.g ? (o.g > 1 ? of('gilded') : of('iron')) : of('leather'));
  if (o.g > 1) k.tube([[...D(wrap[1] + 0.6), r + 0.3] as const, [...D(wrap[1] + 1.2), r + 0.3] as const], of('gilded'));
}
