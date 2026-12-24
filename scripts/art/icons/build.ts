/** Raw stuff and what is built of it (T-065, redrawn in T-175). */
import { of, type Item, type RampId, type Template } from './core.ts';
import { Iso, VOID } from './iso.ts';
import { jewel, trim } from './gear.ts';
import type { Icon, Pt } from './sculpt.ts';

const METALS: readonly RampId[] = ['copper', 'iron', 'silver', 'gilded', 'gatesteel'];
/** What the outside of a box of this material shows, on its two sides, from z0 to z1. */
function dress(k: Icon, q: Iso, o: Item, w: number, z0: number, h: number): void {
  const r = o.p.r, sides: ['l' | 'r', number][] = [['l', w], ['r', w]];
  if (r === 'timber') for (const [s, at] of sides) for (const z of [h / 3, (h * 2) / 3]) q.carve(s, at, [[0.4, z0 + z], [w - 0.4, z0 + z]], -1.6);
  if (r === 'timber') { q.carve('t', z0 + h, [[w / 3, 0.4], [w / 3, w - 0.4]], -1.2); q.carve('t', z0 + h, [[(w * 2) / 3, 0.4], [(w * 2) / 3, w - 0.4]], -1.2); }
  if (METALS.includes(r)) {
    for (const [s, at] of sides) q.carve(s, at, [[1.4, z0 + 1.5], [w - 1.4, z0 + 1.5], [w - 1.4, z0 + h - 1.5], [1.4, z0 + h - 1.5], [1.4, z0 + 1.5]], -1.2);
    for (const [s, at] of sides) for (const a of [0.7, w - 0.7]) for (const z of [0.8, h - 0.8]) k.dot(...q.on(s, at, [a, z0 + z]), o.p, s === 'l' ? 6 : 4, true);
  }
  if (r === 'bone') for (const [s, at] of sides) for (const a of [w * 0.28, w * 0.56, w * 0.84]) q.carve(s, at, [[a, z0 + 0.6], [a, z0 + h - 0.6]], -1.3);
  if (r === 'stone' || r === 'basalt') {
    q.carve('l', w, [[0, z0 + h * 0.5], [w * 0.62, z0 + h * 0.5], [w * 0.62, z0]], -1.4);
    q.carve('r', w, [[0, z0 + h * 0.62], [w * 0.4, z0 + h * 0.62], [w * 0.4, z0 + h]], -1.4);
    q.carve('r', w, [[w * 0.4, z0 + h * 0.62], [w * 0.4, z0 + h * 0.3], [w, z0 + h * 0.3]], -1.2);
  }
}

export const TEMPLATES: Record<string, Template> = {
  log: { paint(k) {
    const one = (y: number, x: number) => {
      k.tube([[x + 2.6, y, 2.3], [x + 15, y - 5, 2.3]], of('timber'));
      k.ball(x + 2.6, y, 1.9, 2.3, of('soil', 'wood'), { b: 2.4, flat: 0.3 });
      k.ring(x + 2.6, y, 0.8, 1, 0.5, of('timber'), { b: -0.6 });
    };
    one(13, 1.4); one(19.6, 1.2); one(18, 5.6);
    k.poly([[14.6, 8.4], [18, 4.2], [20.4, 5.2], [17.4, 7.6]], of('green', 'plant'), { round: 1 });
  } },
  block: { paint(k, o) {
    const q = new Iso(k, 12, 10.8);
    q.box(0, 0, -0.8, 10, 10, 10, o.p, o.p.r === 'soil' ? { top: of('green', 'plant') } : {});
    dress(k, q, o, 10, -0.8, 10);
    if (o.p.r === 'soil') for (const a of [1, 3.4, 5.6, 8.2]) { k.poly([q.p(a - 0.9, 10, 9.3), q.p(a + 0.9, 10, 9.3), q.p(a, 10, 7.2)], of('green', 'plant')); k.poly([q.p(10, a - 0.9, 9.3), q.p(10, a + 0.9, 9.3), q.p(10, a, 7.4)], of('green', 'plant'), { b: -1 }); }
    if (o.g > 1) {
      q.side('l', 10, [[3.2, 4.2], [5, 1.8], [6.8, 4.2], [5, 6.6]], trim(o), 0.4);
      k.gem(...q.p(5, 10, 4.2), 1.1, jewel(o));
      q.side('r', 10, [[3.2, 4.2], [5, 1.8], [6.8, 4.2], [5, 6.6]], trim(o), 0);
    } else if (o.g && o.p.r !== 'ember') q.side('t', 9.2, [[3, 5], [5, 3], [7, 5], [5, 7]], trim(o));
  } },
  brick: { paint(k, o) {
    const q = new Iso(k, 12, 12.6), one = (x: number, y: number, z: number) => {
      q.box(x, y, z, 8.4, 4.3, 3.4, o.p);
      q.carve('t', z + 3.4, [[1.4 + x, y + 2.1], [x + 7, y + 2.1]], -1.1);
    };
    one(0.6, 0.4, 0); one(0.6, 5.2, 0);
    one(0.6, 2.8, 3.6);
    if (o.g > 1) one(0.6, 2.8, 7.2);
  } },
  platform: { paint(k, o) {
    const q = new Iso(k, 12, 7.6);
    for (const [x, y] of [[0.6, 8], [8, 8], [8, 0.6]] as const) q.box(x, y, -6, 1.6, 1.6, 6.4, o.p, { b: -0.7 });
    if (o.g) { k.tube([[...q.p(1.6, 9.6, -4.6), 0.55], [...q.p(9.4, 9.6, -1)  , 0.55]], trim(o)); k.tube([[...q.p(9.6, 1.6, -4.6), 0.55], [...q.p(9.6, 9.4, -1), 0.55]], trim(o), { b: -1 }); }
    q.box(0, 0, 0, 10, 10, 2.4, o.p);
    for (const a of [2.5, 5, 7.5]) q.carve('t', 2.4, [[a, 0.3], [a, 9.7]], -1.5);
    for (const a of [1.2, 3.8, 6.2, 8.8]) { k.dot(...q.p(a, 9.1, 2.4), o.g ? trim(o) : of('iron'), 5, true); k.dot(...q.p(a, 0.9, 2.4), o.g ? trim(o) : of('iron'), 5, true); }
    if (o.g > 1) q.carve('l', 10, [[0.4, 1.2], [9.6, 1.2]], 1.6);
  } },
  pillar: { paint(k, o) {
    const m = o.p;
    if (m.r === 'bone') {
      k.lathe(12, [[5, 3], [19, 3]], m);
      for (const y of [7, 10, 13, 16]) { k.lathe(12, [[y - 1.3, 3.2], [y, 4.4], [y + 1.3, 3.2]], m); }
    } else {
      k.lathe(12, [[4, 3.7], [8, 3.9], [14, 4.1], [20, 3.8]], m, { b: -0.1 });
      if (m.r !== 'ember' && m.r !== 'crimson' && m.r !== 'obsidian') for (const x of k.big ? [9.4, 11, 12.8, 14.6] : [9.5, 12, 14.5]) k.carve([[x, 5.4], [x, 18.6]], -1.1, 0.5);
    }
    k.rect(5.4, 18.6, 13.2, 1.8, m, { round: 0.9, n: [-0.1, -0.1] });
    k.rect(4, 20.2, 16, 2.7, m, { round: 0.9, n: [-0.1, -0.1] });
    k.rect(5.8, 3.8, 12.4, 1.8, m, { round: 0.9, n: [-0.1, -0.1] });
    k.rect(4, 1.2, 16, 2.7, m, { round: 0.9, n: [-0.1, -0.25] });
    if (o.g) for (const x of [4.6, 19.4]) k.ball(x, 4.6, 1.7, 1.7, trim(o));
    if (o.g > 1) { k.lathe(12, [[10.2, 4.4], [12, 4.8], [13.8, 4.4]], trim(o)); k.gem(12, 12, 1.4, jewel(o)); }
  } },
  door: { paint(k, o) {
    const arch = (x: number, y: number, w: number, bot: number): Pt[] => [[x, bot], [x, y + w * 0.36], [x + w * 0.1, y + w * 0.16], [x + w * 0.27, y + w * 0.03], [x + w / 2, y], [x + w * 0.73, y + w * 0.03], [x + w * 0.9, y + w * 0.16], [x + w, y + w * 0.36], [x + w, bot]];
    k.poly(arch(3.4, 1.1, 17.2, 22.9), o.p.r === 'stone' ? of('basalt') : of('stone'), { round: 1.4 });
    k.poly(arch(5.4, 3, 13.2, 22.9), o.p, { round: 0.8, grain: Math.PI / 2 });
    for (const x of [8.7, 12, 15.3]) k.carve([[x, 3.6], [x, 22]], -1.7, 0.6);
    const iron = o.g ? trim(o) : o.p.r === 'iron' ? of('basalt', 'metal') : of('iron');
    for (const y of [9, 17.4]) {
      k.rect(5.4, y, 11.4, 1.5, iron, { n: [-0.1, -0.35] }); k.poly([[16.4, y - 0.5], [18.4, y + 0.75], [16.4, y + 2]], iron);
      for (const x of [6.4, 10, 13.6]) k.dot(x, y + 0.4, iron, 6, true);
    }
    k.ring(16.3, 13.4, 1.3, 1.5, 0.9, o.g ? trim(o) : of('copper'));
    if (o.g > 1) { k.ball(12, 5.9, 1.9, 1.9, trim(o)); k.gem(12, 5.9, 1.1, jewel(o)); }
    else if (o.g) { k.rect(10.2, 4.6, 3.6, 3, VOID, { b: -5 }); k.carve([[12, 4.6], [12, 7.4]], 5, 0); }
  } },
  ladder: { paint(k, o) {
    const x = (y: number) => 4.6 + (22.6 - y) * 0.16, rail = (off: number) => k.tube([[x(22.6) + off, 22.6, 1.25], [x(1.4) + off, 1.4, 1.25]], o.p);
    rail(11.6);
    for (const y of [4.8, 9.3, 13.8, 18.3]) {
      k.tube([[x(y) - 0.4, y + 0.3, 0.95], [x(y) + 12, y - 0.3, 0.95]], o.g > 1 ? trim(o) : o.p, { b: 0.2 });
      if (!o.g) for (const s of [0, 11.6]) { k.carve([[x(y) + s - 1.1, y - 0.8], [x(y) + s + 1.1, y + 0.8]], -1.6, 0); }
    }
    rail(0);
    for (const y of [4.8, 9.3, 13.8, 18.3]) if (o.g) k.dot(x(y) - 0.3, y - 0.2, trim(o), 5); else k.tube([[x(y) - 1, y - 0.7, 0.45], [x(y) + 1, y + 0.8, 0.45]], of('parchment'));
    if (o.g) for (const s of [0, 11.6]) k.ball(x(1.8) + s, 2.4, 1.6, 1.6, trim(o));
  } },
  bones: { paint(k) {
    const m = of('bone'), one = (a: Pt, b: Pt) => k.one(() => {
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
      k.tube([[a[0], a[1], 1.7], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1.2], [b[0], b[1], 1.7]], m);
      for (const [p, s] of [[a, -1], [b, 1]] as const) for (const t of [-1.45, 1.45]) k.ball(p[0] + nx * t + (dx / l) * s * 0.9, p[1] + ny * t + (dy / l) * s * 0.9, 1.75, 1.75, m);
    });
    one([5, 5], [19, 18.6]); one([19, 4.8], [5, 18.8]);
    k.carve([[10, 13.6], [12, 11.6]], -1.4);
  } },
  ore: { paint(k, o) {
    const rock = o.p.r === 'iron' || o.p.r === 'silver' ? of('soil', 'stone') : of(o.g > 1 ? 'basalt' : 'stone');
    k.poly([[3, 15.6], [4.6, 9], [9.4, 4.2], [15.4, 3.2], [20, 8], [21.6, 14.6], [18.4, 20.4], [11, 21.8], [5.2, 20]], rock, { round: 5.6 });
    k.carve([[9.4, 5], [11.2, 9.4], [8.4, 13.2]], -1.2); k.carve([[15.4, 11], [19.6, 13.4]], -1.2); k.carve([[10.6, 15], [12.4, 20.6]], -1.2);
    const lump = (x: number, y: number, r: number) => {
      if (o.p.r === 'ember') k.poly([[x - r, y + r * 0.5], [x - r * 0.4, y - r], [x + r, y - r * 0.6], [x + r * 0.6, y + r]], { r: 'ember', kind: 'soul' }, { round: 0.8, b: 1.6 });
      else k.poly([[x - r, y + r * 0.4], [x - r * 0.5, y - r], [x + r * 0.7, y - r * 0.8], [x + r, y + r * 0.3], [x + r * 0.1, y + r]], o.p, { round: r * 0.8, b: 0.5 });
      k.glint(x - r * 0.35, y - r * 0.4);
    };
    lump(8.4, 9.8, 2.5); lump(15.4, 7.6, 2.1); lump(16.6, 15.6, 2.7); lump(8.6, 17, 2);
    if (k.big) { lump(12.4, 13, 1.1); lump(19.2, 11, 1); lump(5.4, 14.2, 1); }
  } },
  bar: { paint(k, o) {
    const one = (x: number, y: number) => k.one(() => {
      k.poly([[x + 3.2, y], [x + 15.4, y - 3.4], [x + 18, y - 0.6], [x + 6, y + 3]], o.p, { n: [-0.16, -0.62] });
      k.poly([[x + 3.2, y], [x + 6, y + 3], [x + 5.4, y + 7.6], [x + 0.6, y + 3.6]], o.p, { n: [-0.62, 0.1] });
      k.poly([[x + 6, y + 3], [x + 18, y - 0.6], [x + 19.8, y + 3], [x + 5.4, y + 7.6]], o.p, { n: [0.3, 0.42] });
      k.carve([[x + 6.4, y + 0.6], [x + 14.6, y - 1.8]], -1.2);
    });
    if (o.g > 1) one(2, 7);
    one(o.g > 1 ? 1.6 : 2, o.g > 1 ? 13.8 : 9.8);
    if (o.g) { const Y = o.g > 1 ? 4 : 0; k.ball(13, 13.6 + Y, 1.3, 1.1, o.p, { b: -1.6 }); k.dot(12.6, 13 + Y, o.p, 6, true); }
  } },
  crystal: { paint(k, o) {
    const m = o.p, shard = (x: number, y: number, x1: number, y1: number, w: number) => k.blade([x, y], [x1, y1], (t) => (t < 0.72 ? [w * (0.8 + 0.28 * t), w * (0.8 + 0.28 * t)] : [w * (1 - (t - 0.72) / 0.28), w * (1 - (t - 0.72) / 0.28)]), m, { tilt: 0.6 });
    shard(9.6, 20.6, 2.6, 9.4, 1.9); shard(14.6, 20.6, 21.4, 8.8, 2);
    shard(12.6, 21.4, 14.8, 1.6, 2.8); shard(10.4, 21.4, 7.6, 4.8, 2.3); shard(15.4, 21.8, 18.6, 13.6, 1.6);
    k.blob([[3.6, 21.4], [6, 18.2], [11, 19], [15.6, 18], [20.2, 20.4], [19.4, 22.8], [5, 22.8]], of('basalt'), { round: 2.2 });
    k.glint(12.6, 7.6); k.glint(7.2, 9.4);
  } },
};
