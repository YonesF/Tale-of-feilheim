/** Tools and arms, tier by tier (T-065, redrawn in T-175). */
import { D, blade, edge, haft } from './blade.ts';
import { of, type Item, type RampId, type Template } from './core.ts';
import type { Pt, Pt3 } from './sculpt.ts';

const P3 = (p: Pt, r: number): Pt3 => [p[0], p[1], r];
/** The stone a tier sets in its ornate pieces. */
const GEM: Partial<Record<RampId, RampId>> = { crimson: 'topaz', basalt: 'ruby', obsidian: 'amethyst', gatesteel: 'diamond' };
export const jewel = (o: Item) => of(GEM[o.p.r] ?? 'ruby');
/** Metal fittings that stand off the piece's own material. */
export const trim = (o: Item) => of(o.g > 1 ? 'gilded' : o.g ? (o.p.r === 'gilded' ? 'silver' : 'gilded') : o.p.r === 'copper' ? 'iron' : 'copper');

export const TEMPLATES: Record<string, Template> = {
  sword: { s: 'leather', paint(k, o) {
    blade(k, D(7.6), D(27.4), o.p.r === 'timber' ? 1.9 : 2.15, o);
    k.tube([P3(D(1.4), 0.85), P3(D(7), 0.85)], of('leather'), { b: -0.2 });
    for (const s of k.big ? [2.2, 3.1, 4, 4.9, 5.8] : [2.6, 4.2, 5.8]) k.carve([D(s - 0.4, -0.9), D(s + 0.4, 0.9)], -1.3, 0);
    const f = o.p.r === 'timber' ? of('timber') : trim(o);
    if (o.g === 0) k.tube([P3(D(7.3, -3), 0.85), P3(D(7.3, 3), 0.85)], f);
    if (o.g === 1) k.tube([P3(D(8.6, -3.9), 0.6), P3(D(7.3, -2.4), 0.9), P3(D(7.2, 0), 1.05), P3(D(7.3, 2.4), 0.9), P3(D(8.6, 3.9), 0.6)], f, { smooth: true });
    if (o.g === 2) {
      k.tube([P3(D(10.2, -4.1), 0.45), P3(D(8.2, -3.3), 0.8), P3(D(7.2, 0), 1.2), P3(D(8.2, 3.3), 0.8), P3(D(10.2, 4.1), 0.45)], f, { smooth: true });
      k.gem(...D(7.4), 1.35, jewel(o));
    }
    k.ball(...D(0.7), 1.35, 1.35, f);
    if (o.g > 1) k.gem(...D(0.7), 0.7, jewel(o));
  } },
  pick: { s: 'timber', paint(k, o) {
    haft(k, 0.6, 20.5, o, { wrap: [1.6, 5.2] });
    // The head: two horns off a socket, drawn as the bow it cuts through the air.
    const horn = (sg: number) => k.tube([P3(D(21.2, sg * 0.4), 1.75), P3(D(21, sg * 4.4), 1.5), P3(D(18.6, sg * 8.2), 1.05), P3(D(15, sg * 10.6), 0.45)], o.p, { smooth: true });
    k.one(() => { horn(1); horn(-1); });
    if (o.p.r === 'stone') { k.carve([D(20, 4), D(21.6, 5.4)], -1); k.carve([D(20, -4.6), D(21.6, -3.4)], -1); }
    if (o.p.r === 'obsidian' || o.p.r === 'crimson') for (const t of [-6, 6]) k.blade(D(20, t), D(23, t * 1.12), (q) => [0.9 * (1 - q), 0.9 * (1 - q)], o.p);
    k.tube([P3(D(19.4), 1.5), P3(D(22.6), 1.5)], o.g ? trim(o) : of('leather'));
    if (!o.g) { k.carve([D(20.4, -1.5), D(20.4, 1.5)], -1.4, 0); k.carve([D(22, -1.5), D(22, 1.5)], -1.4, 0); }
    if (o.g > 1) k.gem(...D(21), 1.1, jewel(o));
  } },
  axe: { s: 'timber', paint(k, o) {
    haft(k, 0.6, 24.5, o);
    // The bit hangs on the upper left of the haft, its edge a bow.
    const bit = (sg: number, reach: number) => {
      k.blob([D(16.6, sg * 0.5), D(15.4, sg * (reach * 0.5)), D(12.2, sg * reach), D(17.8, sg * (reach + 1.7)), D(23.6, sg * reach), D(21.6, sg * (reach * 0.45)), D(21.4, sg * 0.5)], o.p, { round: 1.5, n: [-0.25, -0.2] });
      k.carve([D(13.6, sg * (reach - 0.7)), D(17.8, sg * (reach + 0.1)), D(22.4, sg * (reach - 0.7))], -1.1);
    };
    bit(-1, 7);
    if (o.g > 1) bit(1, 5.6);
    else k.poly([D(17.4, 0.6), D(17.4, 2.8), D(20.8, 2.8), D(20.8, 0.6)], o.p, { round: 1.2 });
    k.tube([P3(D(16.4), 1.3), P3(D(21.8), 1.3)], o.g ? trim(o) : o.p);
    if (o.g > 1) k.gem(...D(19.1), 1.1, jewel(o));
    else if (o.g) { k.dot(...D(17.6), trim(o), 1); k.dot(...D(20.4), trim(o), 1); }
  } },
  spear: { s: 'timber', paint(k, o) {
    haft(k, 0.4, 19, o, { r: 0.8, wrap: [7, 11.5] });
    if (o.g > 1) for (const sg of [-1, 1]) k.blade(D(17.4, sg * 0.5), D(21.5, sg * 4), (t) => [1 * (1 - t), 1 * (1 - t)], o.p);
    blade(k, D(18), D(27.4), 2.25, o);
    k.tube([P3(D(16.2), 1.15), P3(D(18.6), 1.15)], o.g ? trim(o) : of('leather'));
    // A tassel under the head, blown back.
    k.poly([D(16.4, 0.6), D(14.6, 3), D(12.6, 2.4), D(13.4, 1.6), D(11.8, 1.2), D(15, 0.4)], of(o.g > 1 ? 'violet' : 'red'), { round: 0.9 });
  } },
  bow: { s: 'leather', paint(k, o) {
    // The string first: it passes behind.
    k.tube([[19.6, 21, 0.4], [3, 4.4, 0.4]], of('parchment'));
    const R = o.p.r === 'timber' || o.p.r === 'bone' ? 1.25 : 1.1;
    k.tube([[21.4, 21.8, 0.5], [20.8, 18.6, R * 0.8], [18.6, 12.8, R * 1.12], [14.8, 9.2, R * 1.2], [11.2, 5.4, R * 1.12], [5.4, 3.2, R * 0.8], [2.2, 2.6, 0.5]], o.p, { smooth: true });
    k.tube([[17.4, 12, R + 0.4], [12, 6.6, R + 0.4]], of('leather'), { b: -0.2 });
    for (const t of [0.15, 0.4, 0.65, 0.9]) k.carve([[17.9 - 5.4 * t, 10.6 - 5.4 * t], [16.1 - 5.4 * t, 12.6 - 5.4 * t]], -1.2, 0);
    if (o.g) for (const [x, y] of [[20.4, 17.6], [6.4, 3.6]] as const) k.ball(x, y, 1.45, 1.45, trim(o));
    if (o.g > 1) { k.blade([20.4, 15.4], [23, 12.4], (t) => [1 - t, 1 - t], trim(o)); k.blade([8.6, 3.6], [11.6, 1], (t) => [1 - t, 1 - t], trim(o)); k.gem(14.7, 9.3, 1.2, jewel(o)); }
  } },
  warhammer: { s: 'timber', paint(k, o) {
    haft(k, 0.4, 21, o);
    // A block on the haft: its striking face, and a beak or a second face behind.
    k.poly([D(15.6, -7.4), D(22.6, -7.4), D(22.6, 3.4), D(15.6, 3.4)], o.p, { round: 1.7, n: [-0.1, -0.2] });
    if (o.g > 1) k.blade(D(19, 3), D(17.2, 9.4), (t) => [2.6 * (1 - t), 2.6 * (1 - t)], o.p);
    else k.poly([D(16.6, 3.2), D(21.6, 3.2), D(21.6, 6), D(16.6, 6)], o.p, { round: 1.4 });
    k.poly([D(15.1, -8.2), D(23.1, -8.2), D(23.1, -6.1), D(15.1, -6.1)], o.g ? trim(o) : o.p, { round: 0.9, b: o.g ? 0 : 0.5 });
    k.tube([P3(D(15), 1.4), P3(D(23.4), 1.4)], o.g ? trim(o) : of('leather'));
    if (o.g > 1) k.gem(...D(19.1, -3.4), 1.3, jewel(o));
    else k.carve([D(17, -4.6), D(21.2, -4.6), D(21.2, -2), D(17, -2), D(17, -4.6)], -1);
  } },
  arrows: { s: 'timber', paint(k, o) {
    const one = (off: number, len: number, fl: RampId) => {
      k.tube([P3(D(2, off), 0.5), P3(D(len, off), 0.5)], of('timber'), { b: 0.4 });
      for (const sg of [-1, 1]) k.poly([D(1.4, off + sg * 0.4), D(5.6, off + sg * 0.4), D(4.4, off + sg * 1.9), D(0.2, off + sg * 1.9)], of(fl), { n: [sg * 0.3, sg * 0.4] });
      k.blade(D(len - 1, off), D(len + 4.2, off), (t) => { const w = (t < 0.25 ? 0.5 + t * 4.4 : 1.6 * (1 - (t - 0.25) / 0.75)); return [w, w]; }, o.p);
    };
    const fl: RampId = o.g > 1 ? 'violet' : o.g ? 'white' : 'red';
    one(-5.6, 17, fl); one(5.6, 17, fl); one(0, 22.4, fl);
    k.tube([P3(D(9, -7), 0.7), P3(D(10, 0), 0.8), P3(D(9, 7), 0.7)], of('leather'), { smooth: true });
  } },
};
export { edge };
