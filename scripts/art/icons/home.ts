/** What a home is furnished with, and the stations (T-065, redrawn in T-175). */
import { of, type Item, type RampId, type Template } from './core.ts';
import { jewel, trim } from './gear.ts';
import { Iso, VOID } from './iso.ts';
import type { M, Pt } from './sculpt.ts';

const dark: M = VOID;
const linen = of('white'), quilt = of('red');
/** The seat's cloth: only the finer ones are upholstered. */
const cushion = (o: Item): M => of(o.g > 1 ? (o.p.r === 'crimson' ? 'violet' : 'red') : 'red');

export const TEMPLATES: Record<string, Template> = {
  chair: { paint(k, o) {
    const q = new Iso(k, 12.4, 10.6), m = o.p, f = trim(o), leg = (x: number, y: number) => q.box(x, y, -7, 1.7, 1.7, 7, m, { b: -0.4 });
    leg(0, 0); leg(7.4, 0);
    // The back stands along the far left edge.
    q.box(0, 0, 0, 1.6, 9, o.g > 1 ? 9.6 : 9, m);
    if (o.g) { q.side('r', 1.6, [[1.6, 2.6], [7.4, 2.6], [7.4, 7.4], [4.5, 8.6], [1.6, 7.4]], cushion(o)); }
    else for (const a of [2.8, 4.6, 6.4]) q.carve('r', 1.6, [[a, 2], [a, 7.4]], -2.2);
    leg(0, 7.4);
    q.box(0, 0, -1, 9, 9, 1.8, m);
    if (o.g) q.box(1.7, 0.7, 0.8, 6.8, 7.6, 1, cushion(o), { b: 0.2 });
    leg(7.4, 7.4);
    if (o.g > 1) { for (const y of [0.2, 7.4]) { q.box(1.4, y, 3.4, 7, 1.4, 1.2, f); q.box(7.2, y, 0.8, 1.2, 1.4, 2.8, f, { b: -0.4 }); } k.gem(...q.p(1.6, 4.5, 9), 1.2, jewel(o)); }
    if (o.g) for (const y of [0.8, 8.2]) k.ball(...q.p(0.8, y, o.g > 1 ? 10.4 : 9.8), 1.2, 1.2, f);
  } },
  table: { paint(k, o) {
    const q = new Iso(k, 12, 7), m = o.p, f = trim(o);
    for (const [x, y] of [[0.8, 7.8], [7.8, 7.8], [7.8, 0.8]] as const) q.box(x, y, -7.6, 1.9, 1.9, 8, m, { b: -0.4 });
    q.box(0, 0, 0, 10.6, 10.6, 2, m);
    if (m.r === 'timber') for (const a of [3.5, 7]) q.carve('t', 2, [[a, 0.3], [a, 10.3]], -1.4);
    if (o.g) { q.carve('t', 2, [[1.2, 1.2], [9.4, 1.2], [9.4, 9.4], [1.2, 9.4], [1.2, 1.2]], -1.2); q.side('l', 10.6, [[0, 0.6], [10.6, 0.6], [10.6, 1.4], [0, 1.4]], f); q.side('r', 10.6, [[0, 0.6], [10.6, 0.6], [10.6, 1.4], [0, 1.4]], f, -0.6); }
    if (o.g > 1) { q.side('t', 2, [[3.6, 0], [7, 0], [7, 10.6], [3.6, 10.6]], quilt); q.side('l', 10.6, [[3.6, 2], [7, 2], [7, -1.6], [5.3, -3], [3.6, -1.6]], quilt); k.gem(...q.p(5.3, 10.6, -0.6), 1, jewel(o)); }
    // Something always stands on a table.
    const [x, y] = q.p(5.3, 5.3, 2); k.lathe(x, [[y - 5, 1.6], [y - 3.2, 1.5], [y - 2, 0.6], [y - 0.8, 0.6], [y + 0.2, 1.5]], o.g ? f : of('copper')); k.dot(x - 1, y - 5.2, of('red', 'liquid'), 3); k.dot(x, y - 5.2, of('red', 'liquid'), 4);
  } },
  bed: { s: 'red', paint(k, o) {
    const q = new Iso(k, 9, 9.2), m = o.p, f = trim(o), W = 7.6, D = 13.4;
    q.box(-1.2, 0, -3, 1.4, W, 9.6, m);
    if (o.g) { q.side('r', 0.2, [[1.2, 1.6], [W - 1.2, 1.6], [W - 1.2, 5], [W / 2, 5.8], [1.2, 5]], of('red'), -0.4); }
    q.box(0, 0, -2.6, D, W, 2.8, m, { b: -0.2 });
    q.box(0.2, 0.3, 0.2, D - 0.6, W - 0.6, 2, linen);
    q.box(0.8, 0.9, 2.2, 2.8, W - 1.8, 1.2, linen, { b: 0.6 });
    q.box(5, 0.1, 0.4, D - 5.4, W - 0.1, 2.3, o.s, { b: 0.1 });
    q.side('t', 2.72, [[5, 0.1], [6.4, 0.1], [6.4, W], [5, W]], linen, 0.4);
    if (o.g > 1) q.side('t', 2.72, [[7.6, 0.1], [8.4, 0.1], [8.4, W], [7.6, W]], f);
    q.box(D - 0.6, 0, -3, 1.4, W, 4.4, m);
    if (o.g) for (const [x, y, z] of [[-0.5, 0.6, 7.4], [-0.5, W - 0.6, 7.4], [D + 0.1, 0.6, 2.2], [D + 0.1, W - 0.6, 2.2]] as const) k.ball(...q.p(x, y, z), 1.15, 1.15, f);
    if (o.g > 1) k.gem(...q.p(0.2, W / 2, 6), 1, jewel(o));
  } },
  chest: { s: 'iron', paint(k, o) {
    const q = new Iso(k, 10.6, 12.2), m = o.p, b = o.g ? trim(o) : o.s, W = 12, D = 7.6, H = 5.8;
    q.box(0, 0, -2, W, D, H, m);
    if (m.r === 'timber') for (const z of [0, 2]) { q.carve('l', D, [[0.4, z], [W - 0.4, z]], -1.5); q.carve('r', W, [[0.4, z], [D - 0.4, z]], -1.4); }
    // The lid is a barrel vault laid along the box.
    const z0 = H - 2, arc: Pt[] = [];
    for (let i = 0; i <= 8; i++) { const a = (Math.PI * i) / 8; arc.push([D / 2 - Math.cos(a) * (D / 2), z0 + Math.sin(a) * 4]); }
    k.one(() => {
      for (let i = 8; i >= 1; i--) { const [y0, za] = arc[i - 1], [y1, zb] = arc[i], a = (Math.PI * (i - 0.5)) / 8, h = -Math.cos(a); k.poly([q.p(0, y0, za), q.p(W, y0, za), q.p(W, y1, zb), q.p(0, y1, zb)], m, { n: [-0.5 * h - 0.05, -0.62 * Math.sin(a) + 0.3 * Math.max(0, h)], grain: 0.46 }); }
      q.side('r', W, arc, m);
    });
    const strap = (x: number) => { for (let i = 1; i <= 8; i++) { const [y0, za] = arc[i - 1], [y1, zb] = arc[i], a = (Math.PI * (i - 0.5)) / 8, h = -Math.cos(a); k.one(() => k.poly([q.p(x, y0, za + 0.2), q.p(x + 1.7, y0, za + 0.2), q.p(x + 1.7, y1, zb + 0.2), q.p(x, y1, zb + 0.2)], b, { n: [-0.5 * h - 0.05, -0.6 * Math.sin(a) + 0.3 * Math.max(0, h)] })); } q.side('l', D, [[x, -2], [x + 1.7, -2], [x + 1.7, z0], [x, z0]], b); };
    strap(1.2); strap(W - 2.9);
    q.side('l', D, [[0, z0 - 0.7], [W, z0 - 0.7], [W, z0 + 0.4], [0, z0 + 0.4]], b, 0.3); q.side('r', W, [[0, z0 - 0.7], [D, z0 - 0.7], [D, z0 + 0.4], [0, z0 + 0.4]], b, -0.4);
    const [lx, ly] = q.p(W / 2, D, z0 - 0.4);
    if (o.g > 1) { k.poly([[lx - 2, ly - 2], [lx + 2, ly - 1], [lx + 2, ly + 2], [lx, ly + 3.4], [lx - 2, ly + 1.2]], b, { round: 0.9 }); k.gem(lx, ly + 0.4, 1.1, jewel(o)); }
    else { k.rect(lx - 1.5, ly - 1.5, 3, 3.6, o.g ? b : of('copper'), { round: 0.9 }); k.dot(lx - 0.5, ly, dark, 0); }
  } },
  bookcase: { s: 'red', a: 'blue', paint(k, o) {
    const m = o.p, f = trim(o), colours: RampId[] = ['red', 'blue', 'green', 'violet', 'parchment', 'leather'];
    k.poly([[19.4, 3], [22, 4.4], [22, 21.4], [19.4, 22.6]], m, { b: -1.6, grain: Math.PI / 2 });
    k.rect(2.6, 2.4, 17, 20.4, m, { round: 0.8, grain: Math.PI / 2 });
    k.rect(4.4, 4.6, 13.4, 16.4, dark, { b: -4 });
    let n = o.tier * 3;
    for (const y of [9.4, 15, 20.4]) {
      let x = 4.6;
      while (x < 16.6) {
        const w = 1.3 + ((n * 7) % 3) * 0.45, h = 3.3 + ((n * 5) % 4) * 0.4, c = of(colours[n % 6], 'cloth');
        n++;
        if (n % 9 === 4) { x += 1; continue; }
        if (x + w > 17.8) break;
        k.poly([[x, y - h], [x + w, y - h], [x + w, y], [x, y]], c, { round: 0.8, b: 0.5 });
        k.carve([[x + 0.2, y - h + 1.2], [x + w - 0.2, y - h + 1.2]], 1.8, 0);
        x += w;
      }
      k.rect(3.8, y, 14.6, 1.2, m, { n: [-0.1, -0.4] });
    }
    k.rect(1.6, 1.2, 19.4, 2.2, o.g ? f : m, { round: 0.9, n: [-0.1, -0.3] }); k.rect(2.2, 21.4, 18, 1.5, m, { round: 0.6 });
    if (o.g > 1) { k.poly([[7.6, 2], [11.2, 0.2], [14.8, 2], [11.2, 4.4]], f, { round: 0.8 }); k.gem(11.2, 2.4, 1.1, jewel(o)); }
  } },
  workbench: { paint(k) {
    const q = new Iso(k, 10.6, 9.6), m = of('timber');
    for (const [x, y] of [[0.4, 6.4], [10.6, 6.4], [10.6, 0.4]] as const) q.box(x, y, -8, 1.8, 1.8, 8.4, m, { b: -0.5 });
    q.box(1, 1, -5.4, 10.4, 6.4, 1.2, m, { b: -0.8 });
    q.box(0, 0, 0, 12.8, 8.6, 2.2, m);
    for (const a of [2.9, 5.8]) q.carve('t', 2.2, [[0.4, a], [12.4, a]], -1.4);
    // A saw, a hammer and a vice.
    k.poly([[8, 9.4], [14.4, 12], [13.8, 13.4], [7, 11]], of('iron'), { n: [-0.3, -0.5] }); k.poly([[5.4, 8.4], [8.4, 9.2], [7.4, 11.2], [4.8, 10.2]], of('leather'), { round: 0.9 });
    k.tube([[14, 4.4, 0.7], [18, 9.8, 0.7]], of('leather')); k.tube([[11.8, 5.6, 1.5], [16, 3, 1.4]], of('iron'));
    k.rect(17.4, 12, 3.6, 3, of('iron'), { round: 0.9 });
  } },
  furnace: { paint(k, o) {
    const m = o.p, f = trim(o);
    k.rect(14, 1.2, 5, 6, m, { round: 1 }); k.rect(13.2, 0.9, 6.6, 1.8, m, { round: 0.8, b: 0.4 });
    k.poly([[2, 22.8], [2, 11], [4.4, 7], [8.4, 4.8], [15.6, 4.8], [19.6, 7], [22, 11], [22, 22.8]], m, { round: 2.6 });
    for (const y of [10.4, 14.6, 18.8]) k.carve([[2.6, y], [21.4, y]], -1.3);
    for (const [x, y] of [[8, 7], [14, 6], [4.8, 11], [18.6, 11], [3.8, 15.4], [20, 15.4], [4.8, 19.4], [19, 19.4]] as const) k.carve([[x, y], [x, y + 2.8]], -1.2);
    k.poly([[6.4, 21], [6.4, 14.4], [8.4, 11.2], [12, 10], [15.6, 11.2], [17.6, 14.4], [17.6, 21]], o.g ? f : of('iron'), { round: 1 });
    k.poly([[7.9, 21], [7.9, 14.8], [9.4, 12.6], [12, 11.6], [14.6, 12.6], [16.1, 14.8], [16.1, 21]], dark, { b: -4 });
    k.flame(12, 18.8, 8.4, 7, 'fire', 3); k.flame(9.8, 19, 3.6, 4.4, 'fire', 5); k.flame(14.4, 19, 3.6, 4.8, 'fire', 7);
    for (const x of [8.2, 10.4, 12.6, 14.8]) k.tube([[x, 19.4, 0.8], [x + 1.4, 20.6, 0.8]], of('ember'));
    k.rect(5.4, 20.8, 13.2, 1.9, o.g ? f : of('iron'), { round: 0.8 });
    if (o.g > 1) k.gem(12, 8, 1.5, jewel(o));
  } },
  anvil: { paint(k, o) {
    const m = o.p, f = trim(o), body = m.kind === 'crystal' || m.kind === 'obsidian' ? of('basalt', 'metal') : m;
    // On its block of oak, hooped with iron.
    k.lathe(13, [[16.6, 5.4], [22.8, 6]], of('timber')); k.lathe(13, [[18.6, 5.8], [20, 5.9]], o.g ? f : of('iron'));
    k.lathe(13, [[10, 3.4], [12.4, 2.6], [14.6, 3.2], [17.2, 5.8]], body, { smooth: true });
    k.tube([[9, 8.4, 2.1], [4.6, 7.8, 1.4], [1.6, 6.6, 0.5]], m, { smooth: true });
    k.poly([[7.4, 5.4], [21.6, 5.4], [22.6, 6.8], [22.6, 8.8], [19.4, 11.2], [9.4, 11.2], [7.4, 9.4]], m, { round: 1.8, n: [0, 0.1] });
    k.poly([[7.4, 5.4], [9, 3.9], [21, 3.9], [22.4, 5.4], [21.6, 6.3], [7.4, 6.3]], m, { n: [-0.15, -0.6], b: 0.3 });
    if (o.g) k.rect(8.4, 8.6, 12.4, 1.2, f, { round: 0.5 });
    if (o.g > 1) k.gem(13, 13.4, 1.5, jewel(o));
    // The work, still hot, and what the last blow threw off.
    k.poly([[11, 3.6], [18.4, 3.6], [19.6, 4.4], [18.4, 5.2], [11, 5.2]], of('fire', 'metal'), { b: 1.4 });
    for (const [x, y] of [[10, 1.8], [15, 0.9], [19.6, 1.9]] as const) k.dot(x, y, of('fire'), 5, k.big);
  } },
};
