/** Potions, gems, trinkets, keys, stuffs and the small things of a home (T-065, redrawn in T-175). */
import { of, type Item, type RampId, type Template } from './core.ts';
import { Iso, VOID } from './iso.ts';
import type { Icon, M, Pt } from './sculpt.ts';

const dark: M = VOID, gold = of('gilded'), iron = of('iron'), timber = of('timber'), hide = of('leather');
const gemOf = (r: RampId): M => ({ r, kind: 'gem' });

/** What is inside a flask, up to the line at `y0`, with light gathering at the bottom and a bright rim on top. */
function filled(k: Icon, cx: number, prof: readonly Pt[], y0: number, m: M, seed: number): void {
  const wet: M = { r: m.r, kind: 'liquid' };
  k.lathe(cx, prof, wet, { keep: (_x, y) => y >= y0 });
  const r = prof.reduce((a, p, i) => (i && p[0] >= y0 && prof[i - 1][0] < y0 ? prof[i - 1][1] + ((p[1] - prof[i - 1][1]) * (y0 - prof[i - 1][0])) / (p[0] - prof[i - 1][0]) : a), prof[0][1]);
  k.ball(cx, y0, Math.max(0.6, r - 0.2), 0.8, wet, { b: 2 });
  for (let i = 0; i < 4; i++) { const x = cx + Math.sin(seed * 3 + i * 2.4) * r * 0.55, y = y0 + 2 + ((i * 1.9 + seed) % 5); k.dot(x, y, wet, 6, k.big); }
}
function bottle(k: Icon, o: Item, prof: readonly Pt[], level: number, neck: number, seed: number): void {
  const top = prof[0][0];
  k.lathe(12, prof, of('glass'), { b: -0.4 });
  filled(k, 12, prof.map(([y, r]): Pt => [y, Math.max(0.4, r - 0.9)]), level, o.p, seed);
  k.lathe(12, [[top - 0.6, neck + 0.7], [top + 0.8, neck + 0.7]], of('glass'), { b: 0.6 });
  k.lathe(12, [[top - 3, neck - 0.2], [top - 0.4, neck + 0.1]], o.g > 1 ? gold : timber);
  // The light that runs down the left of the glass.
  const R = Math.max(...prof.map((p) => p[1])), y = prof.find((p) => p[1] === R)![0];
  k.tube([[12 - R * 0.62, y - R * 0.55, 0.42], [12 - R * 0.74, y + R * 0.1, 0.42]], of('white', 'ice'), { b: 1 }); k.dot(12 + R * 0.45, y + R * 0.4, of('white', 'ice'), 5, k.big);
  if (o.g) { k.tube([[12 - neck - 0.7, top + 2, 0.7], [12 + neck + 0.7, top + 2, 0.7]], o.g > 1 ? gold : of('parchment')); }
}

/** The mark a cut gem is known by, besides its colour: each stone has its own cut. */
function cut(k: Icon, pts: readonly Pt[], table: readonly Pt[], m: M): void {
  const n = pts.length, c: Pt = [12, 12], T = table.length;
  k.one(() => {
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], ta = table[Math.floor((i * T) / n)], tb = table[Math.floor((((i + 1) % n) * T) / n)], mx = (a[0] + b[0]) / 2 - c[0], my = (a[1] + b[1]) / 2 - c[1], l = Math.hypot(mx, my);
      k.poly([a, b, tb, ta], { r: m.r, kind: 'ice' }, { n: [(mx / l) * 0.72, (my / l) * 0.72], b: -1.2 });
    }
    k.poly(table, { r: m.r, kind: 'ice' }, { n: [-0.05, 0.1], b: -0.6 });
  });
  const [a, b] = [table[0], table[1 % T]]; k.poly([a, b, [(a[0] + b[0]) / 2 - 0.6, (a[1] + b[1]) / 2 + 3.4]], { r: m.r, kind: 'ice' }, { n: [-0.5, -0.6], b: 0.4 }); k.glint(a[0] + 0.6, a[1] + 0.8);
}
const fan = (n: number, r: number, off = 0, sx = 1, sy = 1): Pt[] => Array.from({ length: n }, (_, i): Pt => { const a = off + (i * Math.PI * 2) / n; return [12 + Math.cos(a) * r * sx, 12 + Math.sin(a) * r * sy]; });
function gemCut(k: Icon, o: Item): void {
  const m = o.p;
  switch (m.r) {
    case 'ruby': cut(k, fan(6, 9.6, -Math.PI / 2), fan(6, 5.4, -Math.PI / 2), m); return;
    case 'sapphire': cut(k, fan(12, 9.4, -Math.PI / 2, 0.86, 1.06), fan(6, 5.2, -Math.PI / 2, 0.86, 1.06), m); return;
    case 'emerald': cut(k, [[7, 2.6], [17, 2.6], [20, 5.6], [20, 18.4], [17, 21.4], [7, 21.4], [4, 18.4], [4, 5.6]], [[9, 6.4], [15, 6.4], [16.4, 7.8], [16.4, 16.2], [15, 17.6], [9, 17.6], [7.6, 16.2], [7.6, 7.8]], m); return;
    case 'amethyst': cut(k, [[12, 1.8], [15.4, 7], [18.6, 13], [18, 18], [15, 21.4], [12, 22.2], [9, 21.4], [6, 18], [5.4, 13], [8.6, 7]], [[12, 8.4], [15, 13.6], [14, 17.4], [12, 18.4], [10, 17.4], [9, 13.6]], m); return;
    case 'topaz': cut(k, fan(4, 10.4, -Math.PI / 2, 0.92), fan(4, 5.4, -Math.PI / 2, 0.92), m); return;
    case 'diamond': k.one(() => {
      const g: M = { r: 'diamond', kind: 'ice' };
      const pts: Pt[] = [[2.4, 9], [6.6, 4.2], [12, 4.2], [17.4, 4.2], [21.6, 9]];
      k.poly([pts[0], pts[1], [8, 9]], g, { n: [-0.5, -0.4] }); k.poly([pts[1], pts[2], [8, 9]], g, { n: [-0.1, -0.7], b: 0.6 }); k.poly([pts[2], [16, 9], [8, 9]], g, { n: [0, -0.2], b: -0.8 }); k.poly([pts[2], pts[3], [16, 9]], g, { n: [0.3, -0.5] }); k.poly([pts[3], pts[4], [16, 9]], g, { n: [0.7, 0], b: -0.6 });
      k.poly([[2.4, 9], [8, 9], [12, 21.6]], g, { n: [-0.5, 0.2] }); k.poly([[8, 9], [16, 9], [12, 21.6]], g, { n: [0, 0.4], b: -1.4 }); k.poly([[16, 9], [21.6, 9], [12, 21.6]], g, { n: [0.7, 0.4], b: -1.2 });
    }); k.glint(7, 5.4); k.glint(9.6, 10.6); return;
    default: // The moonpearl is not cut but polished.
      k.ball(12, 12, 9, 9, { r: 'white', kind: 'wax' }, { b: -0.2 }); k.ring(12, 12, 6.8, 6.8, 0.8, of('soul', 'wax'), { a0: 0.3, a1: 2.2, b: 0.4 }); k.ring(12, 12, 4.8, 4.8, 0.8, of('sapphire', 'wax'), { a0: 0.4, a1: 1.8, b: 1.4 }); k.ball(8.8, 8.2, 2, 1.6, { r: 'white', kind: 'ice' }, { b: 2, rot: -0.7 }); k.glint(8.4, 7.6);
  }
}
function gemRough(k: Icon, o: Item): void {
  const m: M = o.p.r === 'white' ? of('white', 'wax') : { r: o.p.r, kind: 'crystal' }, rock = of('basalt');
  if (o.p.r === 'white') { k.blob([[3, 14], [6, 8], [12, 5.6], [19, 8], [21.4, 14], [18, 20], [7, 20.6]], rock, { round: 4 }); k.ball(12.4, 12, 5.4, 5.2, m); k.ball(10.6, 10, 1.4, 1.2, m, { b: 2 }); k.glint(10.2, 9.4); return; }
  k.poly([[3.4, 17], [6.6, 14.6], [17.6, 14.4], [21.4, 18], [19, 22], [6, 22.2]], rock, { round: 3 });
  const s = ['ruby', 'sapphire', 'emerald', 'amethyst', 'topaz', 'diamond'].indexOf(o.p.r);
  k.poly([[5.6, 15.4], [4.4, 9 + (s % 3)], [8, 3.4 + (s % 2) * 1.6], [12.6, 2 + (s % 3) * 0.8], [17.4, 5.2 - (s % 2)], [19.6, 10.6], [18.4, 16.2], [12, 18.6]], m, { round: 3.4 });
  k.carve([[8, 4.6], [10.4, 9.4], [8.4, 16]], 1.2, 0); k.carve([[12.6, 3], [10.4, 9.4], [16.4, 11], [18.6, 9]], 1.2, 0); k.carve([[16.4, 11], [14.6, 17]], -1, 0); k.glint(9, 6);
}

function ring(k: Icon, o: Item): void {
  const m = o.p, a = o.a, hoop = (w: number, b = 0) => { k.ring(12, 14.6, 6.8, 6.6, w, m, { a0: Math.PI, a1: Math.PI * 2, b: b - 1.2 }); k.ring(12, 14.6, 6.8, 6.6, w, m, { a0: -0.2, a1: Math.PI + 0.2, b }); };
  switch (o.id) {
    case 'lamplighters-ring': hoop(1.9); k.rect(9.2, 2.6, 5.6, 6.8, dark, { b: -3 }); k.flame(12, 8.4, 3.6, 4.8, 'fire', 1); for (const x of [9, 15]) k.tube([[x, 3, 0.6], [x, 9.2, 0.6]], m); k.poly([[8, 3.4], [12, 0.9], [16, 3.4]], m, { round: 0.9 }); k.rect(8.4, 8.8, 7.2, 1.4, m, { round: 0.6 }); return;
    case 'wardens-ring': hoop(2.4); k.poly([[7.4, 3], [16.6, 3], [16.4, 8], [12, 11.4], [7.6, 8]], m, { round: 1.3 }); k.gem(12, 6.2, 2.2, a); return;
    case 'hearthfire-ring': hoop(2.6); k.ball(12, 6.8, 3.9, 3.7, of('basalt', 'metal')); k.gem(12, 6.8, 2.7, a); k.flame(12, 5, 4.4, 4.4, 'fire', 3); k.gem(12, 7.2, 2, a); return;
    case 'oathkeepers-ring': hoop(2.6); for (const s of [-1, 1]) k.tube([[12 + s * 6, 10.4, 1.3], [12 + s * 3.6, 7, 1.1], [12 + s * 1.4, 7.6, 0.6]], m, { smooth: true }); k.ball(12, 5.8, 3.8, 3.8, gold); k.gem(12, 5.8, 2.7, a); return;
    case 'false-sun-signet': hoop(2.8); for (let i = 0; i < 10; i++) { const q = (i * Math.PI) / 5; k.blade([12 + Math.cos(q) * 3, 6.8 + Math.sin(q) * 3], [12 + Math.cos(q) * 6, 6.8 + Math.sin(q) * 5.8], (t) => [1.2 * (1 - t), 1.2 * (1 - t)], m); } k.ball(12, 6.8, 4, 3.9, m); k.gem(12, 6.8, 2.6, a); return;
    default: hoop(2.2); k.carve([[6.4, 17], [9, 20]], -1.4); k.poly([[8.4, 8.8], [9.4, 5], [14.6, 5], [15.6, 8.8]], m, { round: 1 }); k.gem(12, 6.4, 1.9, a); // Plain and dented, as a digger's would be.
  }
}
function amulet(k: Icon, o: Item): void {
  const m = o.p, a = o.a, cord = (c: M, y: number) => k.tube([[4, 1.4, 0.55], [4.6, 6, 0.55], [8.4, 9.8, 0.55], [12, y, 0.6], [15.6, 9.8, 0.55], [19.4, 6, 0.55], [20, 1.4, 0.55]], c, { smooth: true });
  switch (o.id) {
    case 'ossuary-pendant': cord(hide, 11); k.ball(12, 14.6, 4.6, 4.4, m); k.rect(9.8, 17.6, 4.4, 3.2, m, { round: 0.9 }); for (const s of [-1, 1]) k.gem(12 + s * 1.9, 14.9, 1.25, a); k.carve([[12, 17.8], [12, 20.6]], -2.4, 0); k.carve([[10.6, 18.8], [10.6, 20.6]], -2, 0); k.carve([[13.4, 18.8], [13.4, 20.6]], -2, 0); return;
    case 'kindling-amulet': cord(m, 11); k.poly([[12, 9.4], [16.8, 14.4], [15.6, 20], [12, 22.6], [8.4, 20], [7.2, 14.4]], m, { round: 1.6 }); k.flame(12, 19.4, 5.6, 7.4, 'fire', 2); return;
    case 'deepwatch-amulet': cord(of('silver'), 11); k.poly([[2.8, 15.6], [7.6, 11.2], [12, 10.2], [16.4, 11.2], [21.2, 15.6], [16.4, 20], [12, 21], [7.6, 20]], gold, { round: 1.2 }); k.poly([[4.8, 15.6], [8.4, 12.6], [12, 11.8], [15.6, 12.6], [19.2, 15.6], [15.6, 18.6], [12, 19.4], [8.4, 18.6]], m, { round: 1.6 }); k.gem(12, 15.6, 2.9, a); k.poly([[12, 13], [12.7, 15.6], [12, 18.2], [11.3, 15.6]], dark, { b: -5 }); return;
    case 'tidewater-amulet': cord(m, 10); k.lathe(12, [[8.6, 0.6], [11, 2], [15, 5.4], [18.4, 5.8], [21, 4.4], [22.4, 1.6]], m); k.lathe(12, [[11, 0.9], [15, 3.6], [18.2, 4.2], [20.4, 3], [21.2, 1]], { r: a.r, kind: 'liquid' }); k.tube([[8.6, 17.4, 0.55], [10.4, 16.2, 0.6], [12, 17.4, 0.55], [13.8, 16.2, 0.6], [15.4, 17.2, 0.5]], of('diamond', 'ice'), { smooth: true }); k.glint(10.8, 14); return;
    default: cord(gold, 10.6); k.ball(12, 15.6, 6.2, 6.2, m); k.ring(12, 15.6, 6.2, 6.2, 1.3, gold); k.flame(12, 18.6, 6, 8, 'fire', 5); k.gem(12, 17, 1.6, a);
  }
}
function charm(k: Icon, o: Item): void {
  const m = o.p, a = o.a;
  k.ring(12, 3.6, 1.8, 2, 0.9, o.g > 1 ? gold : hide); k.tube([[12, 5.4, 0.6], [12, 8, 0.6]], hide);
  switch (o.id) {
    case 'crowbone-charm': for (const [s, y] of [[-1, 0], [1, 1]] as const) { k.poly([[12 + s * 1.6, 9], [12 + s * 6.6, 14 + y], [12 + s * 6, 21 + y * 0.6], [12 + s * 3.4, 16]], of('basalt', 'cloth'), { round: 1.2 }); k.carve([[12 + s * 2.4, 10.6], [12 + s * 5.6, 19]], 1.4, 0); } k.tube([[12, 7.6, 1.3], [12, 18.4, 1]], m); for (const s of [-1, 1]) { k.ball(12 + s * 1.2, 7.8, 1.4, 1.3, m); k.ball(12 + s * 1.1, 19, 1.4, 1.3, m); } k.gem(12, 13, 1.5, a); return;
    case 'miners-charm': k.tube([[12, 8, 0.8], [12, 21.8, 0.9]], timber); k.tube([[4, 14.4, 0.5], [7.4, 11, 1.2], [12, 9.8, 1.5], [16.6, 11, 1.2], [20, 14.4, 0.5]], m, { smooth: true }); k.gem(12, 10, 1.6, a); return;
    case 'verdant-charm': k.poly([[12, 7.4], [17.6, 11.6], [18, 17], [12, 22.6], [6, 17], [6.4, 11.6]], of('green', 'plant'), { round: 2.6 }); k.tube([[12, 8, 0.6], [12, 22, 0.5]], m); for (const s of [-1, 1]) for (const y of [12, 15.4]) k.tube([[12, y + 1.4, 0.5], [12 + s * 4, y - 0.6, 0.42]], m); k.gem(12, 13.6, 1.6, a); return;
    case 'spark-charm': k.poly([[13.6, 6.6], [7, 14.8], [11, 15.2], [9.4, 22.6], [17.4, 12.8], [13, 12.6], [16, 6.6]], { r: 'topaz', kind: 'ice' }, { round: 1.4 }); k.poly([[5.4, 9], [8.4, 7.6], [7.4, 11]], m); k.poly([[18.6, 17.8], [16, 20], [16.4, 16.4]], m); return;
    case 'pilgrims-charm': { for (let i = 0; i < 7; i++) { const q = Math.PI * (1.12 + i * 0.127); k.poly([[12 + Math.cos(q - 0.2) * 9, 20 + Math.sin(q - 0.2) * 11], [12 + Math.cos(q + 0.2) * 9, 20 + Math.sin(q + 0.2) * 11], [12.6, 20.8], [11.4, 20.8]], m, { round: 1.1 }); } k.poly([[8.6, 19.4], [15.4, 19.4], [14, 22.4], [10, 22.4]], m, { round: 0.9 }); k.gem(12, 19.8, 1.5, a); return; }
    default: k.ball(12, 14.6, 7, 7, m, { keep: (x, y) => Math.hypot(x - 14.8, y - 12.4) > 4.9 }); k.tube([[17.4, 7.4, 0.42], [17.4, 11, 0.42]], gold); k.gem(16.6, 13, 2, a); k.ring(12, 14.6, 7, 7, 0.9, gold, { a0: 0.9, a1: 3.8 });
  }
}

function key(k: Icon, o: Item): void {
  const m = o.p, f = o.g > 1 ? (m.r === 'gilded' ? of('silver') : gold) : m, [bx, by] = [7.2, 7.2], A: Pt = [9.4, 9.4], B: Pt = [21, 21], at = (t: number, s = 0): Pt => [A[0] + (B[0] - A[0]) * t + s * 0.707, A[1] + (B[1] - A[1]) * t - s * 0.707];
  k.tube([[...A, 1.05], [...B, 1.05]], m);
  // The wards: each lock its own teeth.
  const teeth: Record<string, readonly Pt[]> = { 'ossuary-key': [[0.72, 3], [0.92, 3]], 'cellar-key': [[0.9, 3.4]], 'wellgrate-key': [[0.66, 2.4], [0.8, 3.4], [0.94, 2.4]], 'barrow-key': [[0.86, 4]], 'spire-key': [[0.62, 2.2], [0.78, 3.2], [0.94, 4.2]], 'wardens-key': [[0.7, 4], [0.94, 4]], 'cathedral-key': [[0.62, 4.2], [0.78, 3], [0.94, 4.2]], 'crimson-vault-key': [[0.66, 3], [0.8, 4.4], [0.94, 3]], 'key-of-the-gate': [[0.58, 3.4], [0.7, 4.6], [0.82, 3.4], [0.94, 4.6]] };
  for (const [t, l] of teeth[o.id] ?? [[0.8, 3], [0.94, 3]]) k.tube([[...at(t, 0), 0.85], [...at(t, l), 0.85]], m);
  k.tube([[...at(0.12, -1.3), 0.7], [...at(0.12, 1.3), 0.7]], f); if (o.g) k.tube([[...at(0.24, -1.1), 0.6], [...at(0.24, 1.1), 0.6]], f);
  switch (o.id) {
    case 'ossuary-key': k.ball(bx, by, 4.6, 4.4, m); for (const s of [-1, 1]) k.ball(bx + s * 1.8, by + 0.2, 1.2, 1.3, dark, { b: -5 }); k.dot(bx - 0.4, by + 2.4, dark, 0, k.big); return;
    case 'barrow-key': k.ring(bx, by, 3.8, 3.8, 2.6, m); return;
    case 'wellgrate-key': k.ring(bx, by, 4.2, 4.2, 1.6, m); k.tube([[bx - 4, by, 0.6], [bx + 4, by, 0.6]], m); k.tube([[bx, by - 4, 0.6], [bx, by + 4, 0.6]], m); return;
    case 'spire-key': k.lathe(bx, [[2, 0.8], [4, 2.4], [8, 3], [10.4, 4.6]], m); k.ball(bx, 11, 1.1, 1.1, of('copper')); k.ring(bx, 2.4, 1.2, 1.2, 0.8, m); return;
    case 'wardens-key': k.ring(bx, by, 4.2, 4.2, 1.6, m); k.poly([[bx, by - 3.4], [bx + 2.4, by], [bx, by + 3], [bx - 2.4, by]], of('ember')); return;
    case 'cathedral-key': for (let i = 0; i < 12; i++) { const q = (i * Math.PI) / 6; k.tube([[bx, by, 0.8], [bx + Math.cos(q) * (i % 2 ? 4.8 : 5.8), by + Math.sin(q) * (i % 2 ? 4.8 : 5.8), 0.42]], m); } k.ball(bx, by, 3.4, 3.4, m); k.gem(bx, by, 2.1, gemOf('topaz')); return;
    case 'crimson-vault-key': k.poly([[bx - 5, by - 1], [bx - 3, by - 4.8], [bx, by - 2.6], [bx + 3, by - 4.8], [bx + 5, by - 1], [bx, by + 5.4]], gold, { round: 1.3 }); k.gem(bx, by - 0.4, 2.4, gemOf('ruby')); return;
    case 'key-of-the-gate': k.poly([[bx - 4.4, by + 4], [bx - 4.4, by - 2], [bx, by - 5.6], [bx + 4.4, by - 2], [bx + 4.4, by + 4]], m, { round: 1.3 }); k.poly([[bx - 2.6, by + 2.8], [bx - 2.6, by - 1.2], [bx, by - 3.4], [bx + 2.6, by - 1.2], [bx + 2.6, by + 2.8]], dark, { b: -3 }); k.gem(bx, by, 1.8, gemOf('diamond')); for (const s of [-1, 1]) k.ball(bx + s * 4.4, by + 4, 1.1, 1.1, gold); return;
    default: k.ring(bx, by, 4, 4, 1.8, m); k.ball(bx - 3.8, by - 3.8, 1.3, 1.3, m);
  }
}

function scroll(k: Icon, o: Item): void {
  k.poly([[5, 4.6], [18.4, 4.6], [17.6, 11], [18.6, 19], [5.2, 19], [5.9, 11]], o.p, { n: [-0.05, -0.05] });
  const ink = of(o.s.r, 'liquid'), draw = (pts: readonly Pt[]) => k.tube(pts.map(([x, y]) => [x, y, 0.45] as const), ink, { b: -0.4 });
  if (o.id === 'jewellers-folio') { draw([[8.4, 9.6], [12, 7.4], [15.6, 9.6], [12, 16], [8.4, 9.6], [15.6, 9.6]]); draw([[10.4, 9.6], [12, 16], [13.6, 9.6]]); }
  else if (o.id === 'weavers-pattern') for (let i = 0; i < 4; i++) { draw([[8, 8 + i * 2.6], [16, 8 + i * 2.6]]); draw([[8.4 + i * 2.4, 7.4], [8.4 + i * 2.4, 16.4]]); }
  else if (o.id === 'rite-of-kindling') k.flame(12, 14.4, 5, 7.4, 'fire', 3);
  else { draw([[8.4, 16], [8.4, 9], [12, 7], [15.6, 9], [15.6, 16], [8.4, 16]]); draw([[12, 7], [12, 12]]); draw([[10.4, 12], [13.6, 12], [13.6, 14.4], [10.4, 14.4], [10.4, 12]]); }
  for (const y of [4.2, 19.4]) { k.tube([[4.4, y, 1.7], [19.2, y, 1.7]], o.p); for (const x of [3.2, 20.4]) k.ball(x, y, 1.3, 1.5, o.id === 'rite-of-kindling' ? gold : timber); }
  k.ball(17.6, 16.4, 1.9, 1.9, of('red', 'wax')); k.dot(17, 15.8, of('red', 'wax'), 1, k.big);
}
function chart(k: Icon, o: Item): void {
  const x = [2, 8.6, 15.2, 22], y = [5, 3, 5, 3], m = o.p;
  for (let i = 0; i < 3; i++) k.poly([[x[i], y[i]], [x[i + 1], y[i + 1]], [x[i + 1], y[i + 1] + 16.4], [x[i], y[i] + 16.4]], m, { n: [i % 2 ? 0.45 : -0.35, 0.05] });
  const ink = of(o.s.r, 'liquid'), road = o.id === 'undercroft-chart' ? [[4, 9], [7, 12.6], [11, 11], [13.6, 15.4], [18, 14]] : o.id === 'buried-kingdom-chart' ? [[4, 17], [8, 15.4], [12, 12], [16, 13], [19.4, 8]] : [[4, 12], [8.6, 16], [12, 13.6], [16, 16.4], [19.6, 11]];
  for (let i = 0; i < road.length - 1; i++) for (const t of k.big ? [0.1, 0.3, 0.5, 0.7, 0.9] : [0.15, 0.6]) k.dot(road[i][0] + (road[i + 1][0] - road[i][0]) * t, road[i][1] + (road[i + 1][1] - road[i][1]) * t, of('soil'), 1, k.big);
  const [ex, ey] = road[4]; k.tube([[ex - 1.6, ey - 1.6, 0.5], [ex + 1.6, ey + 1.6, 0.5]], ink); k.tube([[ex + 1.6, ey - 1.6, 0.5], [ex - 1.6, ey + 1.6, 0.5]], ink);
  if (o.id === 'undercroft-chart') { k.rect(11, 6, 2.4, 2.6, of('soil'), { b: -1 }); k.poly([[10.4, 6.4], [12.2, 4.6], [14, 6.4]], ink); } else if (o.id === 'buried-kingdom-chart') { k.poly([[4.4, 11], [4.4, 8], [6, 6.4], [7.6, 8], [7.6, 11]], ink, { b: -0.6 }); k.dot(5.6, 9.4, m, 5); } else for (const [a, b] of [[5.6, 8.6], [11.6, 9.4], [16.4, 7.4]] as const) k.ball(a, b, 1.9, 1.7, ink, { keep: (_x, Y) => Y < b, b: -0.4 });
}

const banner = (k: Icon, o: Item): void => {
  const m = o.p, a = o.a, id = o.id;
  k.tube([[2.6, 3.2, 0.95], [21.4, 3.2, 0.95]], o.s); for (const x of [2.6, 21.4]) k.ball(x, 3.2, 1.4, 1.4, a.kind === 'cloth' ? gold : a.r === 'ember' ? iron : a);
  k.poly([[4.8, 3.6], [19.2, 3.6], [19.2, 19], [15.6, 22.4], [12, 19.4], [8.4, 22.4], [4.8, 19]], m, { n: [-0.1, 0] }); for (const x of [7, 12, 17]) k.carve([[x, 4.6], [x - 0.4, 19.4]], x === 12 ? 0.7 : -0.8, 0);
  k.tube([[5.4, 4.6, 0.5], [5.4, 18.8, 0.5], [8.4, 21.4, 0.5], [12, 18.6, 0.5], [15.6, 21.4, 0.5], [18.6, 18.8, 0.5], [18.6, 4.6, 0.5]], a.r === 'ember' ? gold : a);
  if (id === 'banner-of-the-order') k.flame(12, 15, 7, 9.6, 'fire', 2);
  else if (id === 'sunburst-banner') { for (let i = 0; i < 12; i++) { const q = (i * Math.PI) / 6; k.tube([[12, 11, 0.7], [12 + Math.cos(q) * (i % 2 ? 4 : 5.4), 11 + Math.sin(q) * (i % 2 ? 4 : 5.4), 0.42]], gold); } k.ball(12, 11, 2.7, 2.7, gold); k.gem(12, 11, 1.4, gemOf('ruby')); }
  else if (id === 'red-banner') { k.tube([[12, 6.4, 0.9], [12, 16.4, 0.9]], a); k.tube([[8.6, 9.4, 0.9], [15.4, 9.4, 0.9]], a); }
  else if (id === 'blue-banner') k.ball(12, 11, 4.2, 4.2, a, { keep: (x, y) => Math.hypot(x - 13.8, y - 10) > 3.4 });
  else if (id === 'green-banner') { k.tube([[12, 6.4, 0.6], [12, 16.6, 0.8]], a); for (const [y, w] of [[8.4, 2.4], [11, 3.4], [13.6, 4]] as const) for (const s of [-1, 1]) k.tube([[12, y + 1.4, 0.6], [12 + s * w, y - 0.8, 0.45]], a); }
  else if (id === 'violet-banner') { k.blob([[7.6, 11.4], [12, 8], [16.4, 11.4], [12, 14.6]], a, { round: 1 }); k.ball(12, 11.3, 1.7, 1.7, m, { b: -1.4 }); }
  else { k.poly([[12, 6.4], [15.8, 11.2], [12, 16], [8.2, 11.2]], a, { round: 1.2 }); }
};
const rug = (k: Icon, o: Item): void => {
  const m = o.p, P = (u: number, v: number): Pt => [2 + 14.4 * u + 5.4 * v * 0.9, 17.6 - 11.4 * v + 3 * u * v + (u - 0.5) * 2.4], quad = (u0: number, v0: number, u1: number, v1: number): Pt[] => [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  for (let i = 0; i <= 9; i++) k.tube([[...P(i / 9, 0), 0.42], [P(i / 9, 0)[0] - 0.4, P(i / 9, 0)[1] + 2, 0.42]], o.s);
  k.poly(quad(0, 0, 1, 1), m, { n: [-0.1, -0.5], b: -0.5 }); k.one(() => { const e = 0.09; for (const [a, b, c, d] of [[e, e, 1 - e, e], [e, 1 - e, 1 - e, 1 - e], [e, e, e, 1 - e], [1 - e, e, 1 - e, 1 - e]] as const) k.tube([[...P(a, b), 0.6], [...P(c, d), 0.6]], o.a); });
  const c = P(0.5, 0.5);
  if (m.r === 'red') { k.poly([P(0.5, 0.86), P(0.84, 0.5), P(0.5, 0.14), P(0.16, 0.5)], o.s); k.poly([P(0.5, 0.68), P(0.68, 0.5), P(0.5, 0.32), P(0.32, 0.5)], m); k.dot(c[0] - 0.5, c[1] - 0.5, o.a, 5); }
  else if (m.r === 'blue') for (const u of [0.3, 0.5, 0.7]) k.poly(quad(u - 0.05, 0.18, u + 0.05, 0.82), u === 0.5 ? o.a : o.s);
  else if (m.r === 'green') for (const u of [0.28, 0.5, 0.72]) for (const v of [0.32, 0.68]) k.poly([P(u, v + 0.13), P(u + 0.09, v), P(u, v - 0.13), P(u - 0.09, v)], v < 0.5 ? o.s : o.a);
  else { k.ball(...c, 4.4, 3, o.s); k.ball(...c, 3, 2, m, { b: 0.4 }); k.ball(...c, 1.4, 1, o.a); }
};
const heap = (k: Icon, o: Item): void => {
  const m: M = o.p.r === 'ember' ? { r: 'ember', kind: 'earth' } : o.p.r === 'diamond' ? { r: 'diamond', kind: 'earth' } : { r: o.p.r, kind: 'earth' };
  // A pouch lying open, what it held spilled before it.
  if (o.id !== 'sand' && o.id !== 'grave-ash') { k.blob([[8, 4.6], [16.4, 3.4], [21.4, 9], [21, 17], [13, 19], [7, 14]], hide, { round: 4 }); k.tube([[8.8, 5.2, 0.8], [6.6, 9.4, 0.9], [8, 14.4, 0.8]], of('parchment'), { smooth: true }); k.ball(9.4, 9.8, 2.6, 4.2, m, { b: -1.4, rot: 0.2 }); }
  k.blob(o.id === 'sand' ? [[1.8, 20.6], [6, 13.4], [10, 7.4], [13, 6.4], [17, 11.4], [22.2, 20.6], [12, 22.4]] : [[1.8, 20.8], [5, 15.6], [9.4, 12], [13.6, 14], [18, 18], [20.6, 21], [11, 22.6]], m, { round: 5, b: 0.6 });
  if (o.id === 'sand') { k.carve([[6, 15.4], [11, 13.4], [16.6, 15.6]], -1); k.carve([[4.4, 18.6], [11, 17], [19, 19]], -1); }
  if (o.id === 'grave-ash') { for (const [x, y] of [[8.4, 15], [13, 18.6]] as const) k.dot(x, y, of('fire'), 3); k.tube([[13.4, 14, 0.8], [18, 8, 0.7]], of('basalt')); k.tube([[4.6, 17, 0.7], [7, 11.4, 0.6]], of('basalt')); }
  if (o.id === 'bonemeal') { k.tube([[10, 15.4, 0.9], [16.4, 18.4, 0.9]], of('bone'), { b: 1 }); k.ball(16.8, 18.8, 1.5, 1.4, of('bone'), { b: 1 }); }
  const shine = o.p.r === 'ember' ? of('fire') : o.p.r === 'diamond' ? of('diamond', 'ice') : null;
  if (shine) for (const [x, y] of [[6, 16], [9.6, 13.6], [12.6, 17], [5, 19.4], [16, 19.4], [9, 19], [4, 11], [2.6, 14]] as const) k.dot(x, y, shine, y < 14 && x < 5 ? 4 : 6, k.big);
};
function lump(k: Icon, o: Item): void {
  switch (o.id) {
    case 'coal': { const c: M = { r: 'basalt', kind: 'obsidian' }; k.poly([[2, 17], [4, 11.4], [9, 10], [12.4, 14], [11.4, 20], [5.4, 21.4]], c, { round: 2 }); k.poly([[12, 15.4], [15, 11.6], [20, 12], [22.2, 17], [19.4, 21.4], [13.6, 21]], c, { round: 2 }); k.poly([[7, 9.6], [10, 4], [15.6, 3], [18, 8], [15.4, 13], [9.4, 13.4]], c, { round: 2.2 }); for (const [x, y] of [[10.4, 6], [5.4, 13], [16, 14]] as const) k.glint(x, y); return; }
    case 'clay': { const c = of('copper', 'wax'), q = new Iso(k, 12, 9.6); q.box(0, 0, -3.4, 10, 9, 7.4, c, { b: -1 }); q.carve('l', 9, [[0.4, -0.6], [9.6, 0.2]], -1.4); q.carve('r', 10, [[0.4, 0.2], [8.6, -0.6]], -1.2); for (const [x, y] of [[4, 3.4], [6.6, 6]] as const) { const [X, Y] = q.p(x, y, 4); k.ball(X, Y, 1.9, 1, c, { b: -2 }); } k.blob([[2, 20], [5, 17], [8.6, 18.4], [7.6, 21.6], [3.4, 22.4]], c, { round: 2, b: -0.8 }); return; }
    case 'resin': { const c: M = { r: 'fire', kind: 'liquid' }; k.poly([[14, 1.2], [20, 1.2], [20.6, 22.6], [15, 22.6]], timber, { round: 2, grain: 1.5 }); k.blob([[14.6, 5], [16.4, 9], [13.4, 13], [11.6, 18.4], [7.6, 21.4], [4, 18], [5.4, 12.6], [10, 8.6]], c, { round: 3.6, b: -0.6 }); k.glint(8, 12.4); k.glint(7.4, 13.4); return; }
    case 'brimstone': { const c: M = { r: 'topaz', kind: 'crystal' }; for (const [x, y, x1, y1, w] of [[6, 20, 3, 11, 1.8], [18, 20, 21, 9.6, 1.9], [9, 20.4, 8.4, 5, 2.3], [14.6, 20.4, 16, 3.4, 2.6]] as const) k.blade([x, y], [x1, y1], (t) => (t < 0.78 ? [w, w] : [w * (1 - (t - 0.78) / 0.3), w * (1 - (t - 0.78) / 0.3)]), c); k.blob([[2.4, 20], [7, 17], [13, 18.4], [18, 16.8], [21.8, 20.4], [12, 22.8]], of('soil', 'stone'), { round: 2.4 }); return; }
    default: { const c = of('bone', 'wax'), q = new Iso(k, 12, 10); q.box(0, 0, -3, 9.6, 8, 5.6, c); q.carve('t', 2.6, [[3.4, 0.2], [3.4, 7.8]], -1.2); q.box(5.6, 1, 2.6, 3, 4, 2.4, c); k.tube([[4.4, 13.6, 0.5], [6, 12, 0.5], [4.6, 9.6, 0.45]], of('parchment')); }
  }
}
function pot(k: Icon, o: Item, y0: number): void {
  const m = o.s; k.lathe(12, [[y0, 5.6], [y0 + 1.6, 5.8], [y0 + 2, 4.8], [22.4, 3.6]], { r: m.r, kind: m.r === 'copper' ? 'wax' : m.kind }, { smooth: false }); k.carve([[7.6, y0 + 3.6], [16.4, y0 + 3.6]], -1.2);
}
const urn = (k: Icon, o: Item): void => {
  const m: M = { r: o.p.r, kind: o.p.r === 'basalt' ? 'stone' : 'wax' }, a = o.a;
  if (o.id === 'funeral-urn') { k.lathe(12, [[5.4, 3.6], [8, 5.4], [11.6, 6.6], [17, 4.4], [20, 3], [22.6, 4.8]], m); k.lathe(12, [[2, 1], [3.4, 2], [5.6, 4.6]], m); k.ball(12, 1.9, 1.2, 1, a); k.flame(12, 15, 4.6, 6.4, 'fire', 1); return; }
  if (o.id === 'royal-vase') { for (const s of [-1, 1]) k.tube([[12 + s * 2.6, 5, 0.75], [12 + s * 6.4, 5.4, 0.75], [12 + s * 6.4, 9.6, 0.75]], a, { smooth: true }); k.lathe(12, [[2, 3.6], [4, 2], [7, 2.2], [11.4, 6.2], [16, 4.6], [19.6, 1.8], [22.6, 4.4]], m); for (const [y, r] of [[2, 3.7], [7, 2.6], [19.4, 2.4]] as const) k.lathe(12, [[y, r], [y + 1.1, r]], a); k.poly([[12, 8.6], [14.6, 11.6], [12, 14.8], [9.4, 11.6]], a, { round: 1 }); k.gem(12, 11.6, 1.2, gemOf('sapphire')); return; }
  k.lathe(12, [[3, 3.4], [5, 2.6], [8, 4.4], [12.6, 7], [18, 5.4], [22.4, 3.6]], m); k.ball(12, 3.4, 3.2, 1, dark, { b: -3 }); k.tube([[5.4, 11, 0.55], [12, 12.4, 0.55], [18.6, 11, 0.55]], a, { smooth: true }); for (const x of [6.4, 9.2, 12, 14.8, 17.6]) k.dot(x - 0.4, 14.4 - Math.abs(x - 12) * 0.12, a, 5); k.tube([[5.8, 16, 0.45], [12, 17.4, 0.45], [18.2, 16, 0.45]], a, { smooth: true });
};

export const TEMPLATES: Record<string, Template> = {
  'potion-flask': { paint: (k, o) => bottle(k, o, [[6, 1.7], [9, 1.8], [11, 4], [15, 7], [19, 6.4], [22.2, 4]], 11.6, 1.6, o.p.r.length) },
  'potion-bottle': { paint: (k, o) => bottle(k, o, [[6.4, 1.8], [8.4, 1.9], [10, 5], [20.6, 5.6], [22.4, 5]], 11, 1.7, o.p.r.length + 2) },
  'potion-cone': { paint: (k, o) => { bottle(k, o, [[6, 1.6], [10, 1.8], [20.4, 7.6], [22.2, 7]], 13, 1.5, o.p.r.length + 4); if (o.id === 'wildfire-flask') { k.tube([[12, 3.4, 0.6], [14.6, 1.8, 0.5]], of('parchment')); k.flame(15.6, 2.6, 2.4, 2, 'fire', 1); } } },
  'gem-cut': { paint: gemCut },
  'gem-rough': { paint: gemRough },
  'trinket-ring': { a: 'ruby', paint: ring },
  'trinket-amulet': { a: 'sapphire', paint: amulet },
  'trinket-charm': { s: 'leather', a: 'emerald', paint: charm },
  'key-ward': { paint: key },
  'scroll-roll': { s: 'red', paint: scroll },
  'map-folded': { s: 'red', paint: chart },
  feather: { s: 'bone', paint(k, o) {
    const m: M = { r: o.p.r, kind: 'cloth' }, dawn = o.p.r === 'topaz';
    k.blob([[6.4, 17.6], [6, 12.6], [9.6, 7], [15.4, 2.8], [21.4, 1.8], [20.4, 8], [16.4, 13.4], [11, 17.6]], m, { round: 2.6, b: dawn ? 0.2 : 0.4 });
    k.tube([[2.4, 22, 0.5], [8, 15.6, 0.6], [14, 9.4, 0.5], [20.4, 2.8, 0.42]], o.s, { smooth: true });
    for (const t of [0.12, 0.3, 0.48, 0.66, 0.84]) { const x = 8 + t * 12, y = 15.6 - t * 12.4; k.carve([[x, y], [x + 1.4, y + 3.4]], -1.3, 0); k.carve([[x, y], [x - 3, y - 1.4]], -1.1, 0); }
    if (dawn) k.gem(17.4, 5.8, 1.3, gemOf('ruby')); else k.poly([[12.6, 17.6], [14.4, 13], [16, 14.4]], dark, { b: -3 });
  } },
  pelt: { paint(k, o) {
    const m: M = { r: o.p.r, kind: 'earth' };
    k.blob([[12, 2.4], [15.4, 4.4], [21.4, 3.2], [20.6, 8.4], [17.8, 11], [19, 16], [22, 20.6], [17, 20.4], [12, 22.4], [7, 20.4], [2, 20.6], [5, 16], [6.2, 11], [3.4, 8.4], [2.6, 3.2], [8.6, 4.4]], m, { round: 2.2, b: 0.3 });
    k.blob([[12, 6], [15, 9], [15.4, 15], [12, 18.4], [8.6, 15], [9, 9]], m, { b: 1.2, round: 1.4 }); k.carve([[12, 5], [12, 19]], -1); for (const [x, y] of [[6.6, 5.4], [17.4, 5.4], [6, 18], [18, 18], [8, 13], [16, 13]] as const) k.carve([[x, y], [x + (x < 12 ? -1 : 1), y + 1.6]], -1.4, 0);
  } },
  'silk-spool': { s: 'timber', paint(k, o) {
    const m = of(o.p.r, 'cloth'); k.lathe(11.4, [[6.4, 5], [12, 5.6], [18, 5]], m, { b: 0.5 }); for (const y of k.big ? [7.4, 8.8, 10.2, 11.6, 13, 14.4, 15.8, 17.2] : [8, 10.2, 12.4, 14.6, 16.8]) k.carve([[5.6, y - 0.6], [11.4, y + 0.6], [17.2, y - 0.6]], -1.1, 0);
    for (const y of [3.4, 18.4]) { k.ball(11.4, y + 1.8, 7, 2, o.s, { b: -0.4 }); k.ball(11.4, y + 1, 7, 2, o.s, { b: 0.3 }); } k.ball(11.4, 4.2, 1.6, 0.7, dark, { b: -4 }); k.tube([[16.4, 13, 0.45], [19.6, 14.6, 0.45], [21.4, 18, 0.45], [19.6, 21.6, 0.45]], m, { smooth: true, b: 1 });
  } },
  'ichor-drop': { paint(k, o) {
    const m: M = { r: o.p.r, kind: 'liquid' }; k.blob([[2, 20], [6, 17.6], [12, 18.4], [18, 17.4], [22, 20], [17, 22.6], [6, 22.6]], m, { round: 1.8, b: -1 }); k.lathe(12, [[1.8, 0.3], [6, 1.8], [11, 5], [14.6, 6], [18.4, 4.6], [20, 2]], m, { b: -0.6 }); k.ball(4.4, 13, 1.5, 1.9, m); k.ball(19.6, 11.4, 1.2, 1.6, m); k.tube([[8.6, 11, 0.6], [8, 14.4, 0.6]], m, { b: 3 }); k.glint(9.4, 9.4);
  } },
  'soul-shard': { paint(k, o) {
    const m: M = { r: o.p.r, kind: 'crystal' }, soul = o.p.r === 'soul';
    k.blade([12, 22.4], [soul ? 13 : 9.6, 1.6], (t) => { const w = t < 0.38 ? 1.6 + t * 9 : 5 * (1 - (t - 0.38) / 0.62); return [w, w * 0.82]; }, m, { tilt: 0.6 });
    if (soul) { k.ball(12, 12.4, 2.4, 2.8, of('white', 'soul'), { b: 1.4 }); for (const s of [-1, 1]) k.dot(12 + s * 1.1 - 0.5, 11.8, dark, 0, k.big); }
    for (const [x, y, r] of [[4.6, 16, 1.5], [19.6, 15, 1.7], [18.6, 6, 1.2], [5.4, 6.4, 1]] as const) k.poly([[x, y - r * 1.6], [x + r, y], [x, y + r * 1.6], [x - r, y]], m, { round: 0.8, b: 0.6 }); k.glint(10.6, 8);
  } },
  'dust-heap': { paint: heap },
  'cloth-bolt': { s: 'white', paint(k, o) {
    const m: M = { r: o.p.r, kind: o.p.r === 'leather' ? 'leather' : 'cloth' };
    k.poly([[5, 11.4], [21, 7.4], [22, 17.6], [6.4, 22.2]], m, { n: [0.05, 0.1], b: 0 }); k.carve([[8, 15], [21.4, 11.4]], -1); k.carve([[8, 18.6], [21.6, 15]], -1);
    k.tube([[5.6, 9, 4], [19.6, 5.4, 4]], m, { b: 0.3 }); k.ball(5.4, 9, 3.4, 4, m, { flat: 0.3, b: -0.8 }); k.ring(5.4, 9, 1.9, 2.4, 0.6, m, { b: 1.2 }); k.ball(5.4, 9, 0.9, 1.1, o.p.r === 'leather' ? dark : o.s, { b: -0.6 });
    if (o.id === 'royal-velvet') { k.tube([[6.4, 20.8, 0.7], [21.8, 16.4, 0.7]], o.s); for (const [x, y] of [[11, 16], [17, 14.4]] as const) k.poly([[x, y - 1.6], [x + 1.3, y], [x, y + 1.6], [x - 1.3, y]], o.s); }
    if (o.id === 'tanned-leather') for (const x of [9, 13, 17]) k.dot(x, 20.2 - (x - 9) * 0.3, of('copper'), 5, k.big);
  } },
  'rope-coil': { paint(k, o) {
    for (let i = 0; i < 4; i++) k.ring(11.4, 17.4 - i * 2.9, 7.8, 3.2, 2.5, o.p, { b: i * 0.12 });
    k.ball(11.4, 8, 5.2, 1.6, dark, { b: -3 }); k.tube([[18.4, 9.4, 1.25], [20.6, 13.4, 1.25], [21, 20.8, 1.1]], o.p, { smooth: true });
    for (let i = 0; i < 4; i++) for (let a = 0.25; a < 3; a += k.big ? 0.32 : 0.5) { const x = 11.4 + Math.cos(a) * 7.8, y = 17.4 - i * 2.9 + Math.sin(a) * 3.2; k.carve([[x - 0.5, y - 1], [x + 0.5, y + 1]], -1.4, 0); } k.tube([[20.2, 19, 1.5], [21.6, 19, 1.5]], of('red'));
  } },
  'chain-links': { paint(k, o) {
    const link = (x: number, y: number) => { const c = Math.SQRT1_2, pts = Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI * 2, u = Math.cos(a) * 4.2, v = Math.sin(a) * 2.5; return [x + (u - v) * c, y + (u + v) * c, 0.95] as const; }); k.tube(pts, o.p); };
    link(5.6, 5.6); link(18.4, 18.4); link(12, 12); k.tube([[8.4, 7.4, 0.95], [9.6, 9.2, 0.95]], o.p); k.tube([[15, 14.6, 0.95], [16.4, 15.8, 0.95]], o.p);
  } },
  'glass-pane': { s: 'iron', paint(k, o) {
    k.poly([[4, 4.6], [18.6, 1.6], [20.4, 19], [5.6, 22.4]], o.s, { round: 1.2 }); const P = (u: number, v: number): Pt => [5.6 + 11.6 * u + 1.6 * v, 6 - 2.4 * u + 14.4 * v]; const pane = (a: number, b: number, c: number, d: number) => k.poly([P(a, b), P(c, b), P(c, d), P(a, d)], { r: 'glass', kind: 'ice' }, { n: [0.2, 0.2], b: -1.2 });
    pane(0, 0, 0.45, 0.45); pane(0.55, 0, 1, 0.45); pane(0, 0.55, 0.45, 1); pane(0.55, 0.55, 1, 1); for (const [u, v] of [[0.08, 0.36], [0.62, 0.36], [0.08, 0.92], [0.62, 0.92]] as const) { k.carve([P(u, v), P(u + 0.3, v - 0.3)], 2.4, 0); if (k.big) k.carve([P(u + 0.14, v), P(u + 0.34, v - 0.2)], 1.6, 0); }
  } },
  lump: { paint: lump },
  'moss-tuft': { s: 'soil', paint(k, o) {
    const glow = o.p.r === 'emerald', m: M = { r: o.p.r, kind: 'plant' }; k.blob([[2.4, 18.6], [6, 15.6], [18, 15.4], [21.8, 18.6], [18, 22.4], [6, 22.6]], { r: o.s.r, kind: o.s.r === 'soil' ? 'earth' : 'stone' }, { round: 3 });
    for (const [x, y, r] of [[6.4, 14.4, 3.8], [17.6, 14, 3.8], [12, 11.6, 5], [8.4, 17, 3], [15.6, 17, 3]] as const) k.ball(x, y, r, r * 0.86, m, { b: glow ? 0.8 : 0 });
    for (const [x, y, h] of [[7, 11, 4], [11, 7, 4.6], [14, 7.4, 3.6], [18, 10.6, 3.6]] as const) { k.tube([[x, y, 0.45], [x + 0.6, y - h, 0.42]], m, { b: 0.6 }); k.ball(x + 0.6, y - h, 0.95, 0.95, glow ? { r: 'emerald', kind: 'ice' } : of('red', 'wax'), { b: 0.6 }); } if (glow) for (const [x, y] of [[4, 8], [21, 7], [9, 15], [14.6, 13]] as const) k.dot(x, y, { r: 'emerald', kind: 'ice' }, 6, k.big);
  } },
  mushroom: { s: 'bone', paint(k, o) {
    const id = o.id, r0: RampId = o.p.r === 'ember' ? 'fire' : o.p.r, stalk = of(o.s.r === 'stone' ? 'stone' : 'bone', 'wax'), cap: M = { r: r0, kind: 'wax' }, tall = { bloodcap: 0.95, palecap: 0.62, firecap: 1.5, gloomcap: 1.15 }[id] ?? 1, b = r0 === 'fire' ? -0.5 : 0;
    const one = (x: number, y: number, r: number, h: number) => {
      k.lathe(x, [[y, r * 0.3], [y + h * 0.7, r * 0.34], [y + h, r * 0.5]], stalk); k.ball(x, y + 0.4, r * 0.92, r * 0.34, stalk, { b: -1.8 }); k.ball(x, y + 0.2, r, r * tall, cap, { keep: (_X, Y) => Y <= y + 0.4, b });
      if (id === 'palecap') for (const u of [-0.6, -0.2, 0.2, 0.6]) k.carve([[x + u * r * 0.4, y - r * tall * 0.8], [x + u * r, y]], -0.9, 0);
      else if (id === 'gloomcap') for (const u of [-0.7, 0, 0.7]) k.tube([[x + u * r, y + 0.4, 0.45], [x + u * r, y + r * 0.4 + 0.6, 0.45]], cap, { b: 0.6 });
      else for (const [u, v] of [[-0.5, -0.35], [0.1, -0.7], [0.5, -0.25]] as const) k.dot(x + u * r, y + v * r * tall, of(id === 'firecap' ? 'topaz' : 'white', 'wax'), 5, r < 4 && k.big);
    };
    k.blob([[3, 21], [8, 19.4], [16, 19.6], [21, 21], [12, 23]], of('soil'), { round: 1.4 }); one(18, 13.6, 3.6, 7); one(5.8, 15.4, 3, 5.4); one(11.4, 9.6, 6.6, 11.4);
  } },
  'dye-pot': { s: 'copper', paint(k, o) {
    const c: M = { r: o.p.r, kind: 'liquid' }, w: M = { r: o.s.r, kind: o.s.r === 'copper' ? 'wax' : 'stone' }; k.lathe(12, [[8.6, 6.6], [10.6, 6.2], [15, 8], [20, 6.6], [22.4, 5.4]], w); k.ball(12, 8.8, 7.2, 2.6, w, { b: 0.6 }); k.ball(12, 8.9, 5.8, 1.8, c, { b: 0.4 });
    k.poly([[7, 9.6], [9.4, 10.4], [9.4, 15.6], [8.4, 17.4], [7.4, 15.4]], c, { round: 1 }); k.poly([[13.4, 10.6], [15.4, 10.2], [15.2, 13], [14.4, 14]], c, { round: 0.8 }); k.tube([[13, 9, 0.8], [18.4, 1.8, 0.7]], timber); k.tube([[12.4, 9.2, 1], [14, 7, 0.9]], c); k.glint(9.6, 8.4);
  } },
  banner: { s: 'timber', a: 'gilded', paint: banner },
  rug: { s: 'white', a: 'gilded', paint: rug },
  'potted-plant': { s: 'copper', paint(k, o) {
    const leaf: M = { r: o.id === 'potted-heather' ? 'green' : o.p.r, kind: 'plant' };
    if (o.id === 'potted-fern') for (const [x1, y1, x2, y2] of [[7, 5, 2.4, 10], [9.4, 2.4, 6, 3], [12, 2, 13, 1.6], [15, 3, 19, 4], [17.4, 6, 21.8, 11]] as const) { k.tube([[12, 14.6, 0.6], [(12 + x1) / 2, (14 + y1) / 2, 0.6], [x1, y1, 0.6], [x2, y2, 0.42]], leaf, { smooth: true }); for (const t of [0.35, 0.6, 0.85]) { const x = 12 + (x1 - 12) * t, y = 14.6 + (y1 - 14.6) * t; for (const s of [-1, 1]) k.tube([[x, y, 0.55], [x + s * 2.2, y + 0.8, 0.42]], leaf, { b: s < 0 ? 0.6 : -0.4 }); } }
    else if (o.id === 'potted-glowmoss') { for (const [x, y, r] of [[8.4, 11.4, 3.4], [15.6, 11.4, 3.4], [12, 9, 4.2]] as const) k.ball(x, y, r, r * 0.9, leaf, { b: 0.9 }); for (const [x, y] of [[8, 5], [12.6, 2.6], [16.6, 5.4]] as const) { k.tube([[x, y, 0.42], [12 + (x - 12) * 0.7, 9, 0.45]], leaf); k.ball(x, y, 1.2, 1.2, { r: 'emerald', kind: 'ice' }, { b: 0.8 }); } }
    else for (const [x, y] of [[5.4, 6.4], [8.6, 3], [12, 1.8], [15.4, 3], [18.6, 6.4]] as const) { k.tube([[12 + (x - 12) * 0.3, 14.6, 0.5], [x, y, 0.5]], leaf); for (const t of [0, 0.22, 0.44]) k.ball(x + (12 + (x - 12) * 0.3 - x) * t, y + (14.6 - y) * t, 1.35, 1.2, { r: 'violet', kind: 'wax' }, { b: t ? 0 : 0.6 }); }
    k.ball(12, 14, 5.2, 1.4, of('soil'), { b: -0.6 }); pot(k, o, 13.6);
  } },
  statue: { paint(k, o) {
    const m = o.p.r === 'white' ? of('white', 'wax') : o.p, king = o.g > 1; k.rect(6, 19, 12, 3.8, king ? of('basalt', 'metal') : m, { round: 0.9 }); k.rect(7.6, 17.8, 8.8, 1.6, m, { round: 0.7 });
    k.blob([[4.4, 18], [5.6, 14.4], [10, 12.6], [14, 12.6], [18.4, 14.4], [19.6, 18]], m, { round: 2.6 }); k.tube([[12, 10, 2], [12, 13.6, 2.3]], m, { b: -0.6 });
    if (o.id !== 'founders-bust') k.blob([[7.4, 6], [7, 12.4], [9, 14], [15, 14], [17, 12.4], [16.6, 6]], m, { round: 2, b: -0.8 });
    k.ball(12, 7.6, 3.9, 4.7, m); if (o.id === 'founders-bust') k.blob([[8.6, 9], [9.4, 14], [12, 16], [14.6, 14], [15.4, 9], [12, 10.4]], m, { round: 2, b: 0.3 });
    k.carve([[9.6, 6.8], [11, 6.6]], -2); k.carve([[13, 6.6], [14.4, 6.8]], -2); k.carve([[12, 6.8], [12, 9]], 1); k.carve([[11, 10.6], [13, 10.6]], -1.8);
    if (king) { for (const [x, h] of [[8.6, 1.6], [10.4, 2.4], [12, 0.9], [13.6, 2.4], [15.4, 1.6]] as const) k.poly([[x - 0.9, 4.6], [x, h], [x + 0.9, 4.6]], of('topaz', 'metal')); k.tube([[8.4, 4.6, 0.8], [12, 5.2, 0.8], [15.6, 4.6, 0.8]], of('topaz', 'metal'), { smooth: true }); k.gem(12, 4.8, 0.9, gemOf('ruby')); k.gem(12, 15.8, 1.2, gemOf('ruby')); } else if (o.id === 'pale-bust') k.tube([[8.2, 5, 0.6], [12, 4, 0.6], [15.8, 5, 0.6]], of('green', 'plant'), { smooth: true }); else k.dot(11.6, 20.4, of('copper'), 5);
  } },
  painting: { s: 'gilded', a: 'emerald', paint(k, o) {
    k.rect(1.6, 3, 20.8, 18, o.s.r === 'iron' ? iron : o.s, { round: 2 }); for (const [x, y] of [[3, 4.4], [21, 4.4], [3, 19.6], [21, 19.6]] as const) k.ball(x, y, 1.6, 1.6, o.s.r === 'timber' ? of('copper') : o.s, { b: 0.5 });
    const inside = (x: number, y: number) => x > 4.2 && x < 19.8 && y > 5.6 && y < 18.4, flat = (pts: readonly Pt[], r: RampId, b: number) => k.poly(pts, { r, kind: 'wax' }, { b, keep: inside }), sky = o.p.r;
    flat([[4, 5], [20, 5], [20, 19], [4, 19]], sky, -2.2); flat([[4, 9], [20, 9], [20, 19], [4, 19]], sky, -1); flat([[4, 12.6], [20, 12.6], [20, 19], [4, 19]], sky, 0);
    if (o.id === 'moonlit-vale') { k.ball(15, 8.6, 1.9, 1.9, of('white', 'wax'), { b: 1 }); flat([[4, 14], [8, 10.4], [12, 13.4], [16, 11], [20, 14], [20, 19], [4, 19]], 'basalt', -1.2); flat([[4, 16.4], [10, 14.8], [20, 16.8], [20, 19], [4, 19]], 'green', -1); k.dot(8.4, 14.6, of('fire'), 5, k.big); k.dot(11, 15.4, of('fire'), 4, k.big); }
    else if (o.id === 'sunlit-crossing') { k.ball(12, 10, 2.8, 2.8, of('topaz', 'wax'), { b: 1.4 }); for (const [x, h] of [[6.4, 8], [9, 10.4], [15, 10.4], [17.6, 7.4]] as const) flat([[x - 1, h + 1], [x, h - 1], [x + 1, h + 1], [x + 1, 19], [x - 1, 19]], 'gilded', -1.4); flat([[4, 16.6], [20, 16.6], [20, 19], [4, 19]], 'emerald', -0.4); }
    else { k.ball(8, 13, 2.6, 2.6, of('fire', 'wax'), { b: 1, keep: inside }); flat([[4, 15.4], [8, 13.4], [12, 15.4], [15, 13], [20, 15.6], [20, 19], [4, 19]], 'basalt', -2); flat([[14.4, 14], [15, 9.4], [15.6, 14]], 'basalt', -2.4); }
    k.carve([[4.4, 5.8], [19.4, 5.8]], -1, 0);
  } },
  barrel: { s: 'iron', paint(k, o) {
    if (o.id === 'ale-cask') { // On its side in a cradle, with a tap.
      k.tube([[4.6, 21.6, 1.2], [19.4, 21.6, 1.2]], timber, { b: -0.6 }); for (const x of [5.4, 18.6]) k.tube([[x, 21.6, 1.1], [x + (x < 12 ? 1.6 : -1.6), 17.4, 1]], timber, { b: -0.4 }); k.ball(12, 11.4, 8.9, 8.9, o.s); k.ball(12, 11.4, 7.4, 7.4, o.p, { flat: 0.35 }); for (const x of [7.4, 10.4, 13.6, 16.6]) k.carve([[x, 5], [x, 18]], -1.6); k.rect(6, 10.4, 12, 1.8, o.p, { round: 0.8, b: 0.6 }); k.tube([[12, 15.4, 1], [12, 18.6, 0.9]], o.s); k.tube([[10.4, 14.4, 0.7], [13.6, 14.4, 0.7]], o.s); k.dot(11.6, 20, of('topaz', 'liquid'), 5); return;
    }
    k.lathe(12, [[3, 6], [12, 8.4], [22, 6.2]], o.p); for (const x of [6.6, 9.4, 12, 14.8, 17.6]) k.carve([[12 + (x - 12) * 0.76, 4], [x, 12], [12 + (x - 12) * 0.78, 21.6]], -1.5); k.ball(12, 3.6, 5.9, 1.7, o.p, { b: 0.8, flat: 0.3 }); k.carve([[7.6, 3.6], [16.4, 3.6]], -1.2, 0); for (const [y, r] of [[6, 7.4], [16.8, 7.9]] as const) k.lathe(12, [[y, r], [y + 1.7, r + (y < 12 ? 0.3 : -0.3)]], o.s);
  } },
  crate: { s: 'iron', paint(k, o) {
    const q = new Iso(k, 12, 10.6), W = 10, m = o.p, royal = o.id === 'royal-crate'; q.box(0, 0, -0.6, W, W, 9.4, m, { b: -0.8 });
    for (const [s, at] of [['l', W], ['r', W]] as const) { for (const z of [2.6, 5.4]) q.carve(s, at, [[1.6, z], [W - 1.6, z]], -1.4); const b = s === 'l' ? 0.6 : 0; for (const r of [[0, -0.6, W, 1], [0, 7.2, W, 8.8]] as const) q.side(s, at, [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], m, b); for (const a of [0, W - 1.7]) q.side(s, at, [[a, -0.6], [a + 1.7, -0.6], [a + 1.7, 8.8], [a, 8.8]], royal ? o.s : m, b); if (!royal) q.side(s, at, [[1.7, 1], [3.2, 1], [8.3, 7.2], [6.8, 7.2]], m, b); }
    for (const a of [2.5, 5, 7.5]) q.carve('t', 8.8, [[a, 0.4], [a, 9.6]], -1.4); if (royal) { const [x, y] = q.p(5, W, 4.2); k.poly([[x - 2.4, y + 1.2], [x - 2.4, y - 2.6], [x - 1, y - 0.6], [x, y - 2.6], [x + 1, y - 0.2], [x + 2.4, y - 0.4], [x + 2.4, y + 3]], o.s, { round: 0.6 }); k.gem(x, y + 0.9, 0.9, gemOf('ruby')); } else for (const a of [0.9, W - 0.9]) for (const z of [0.2, 8]) k.dot(...q.p(a, W, z), o.s, 5, k.big);
  } },
  skull: { paint(k, o) {
    const m = o.p, eye = o.g ? gemOf('ruby') : null; k.ball(12, 9.6, 8.4, 7.8, m); k.blob([[6, 12], [7.4, 17], [9, 20.6], [15, 20.6], [16.6, 17], [18, 12]], m, { round: 2.2 }); for (const s of [-1, 1]) { k.ball(12 + s * 3.8, 11.4, 2.5, 2.6, dark, { b: -5 }); k.tube([[12 + s * 6.8, 8.6, 0.6], [12 + s * 3.6, 7.8, 0.6], [12 + s * 1.4, 9.4, 0.5]], m, { smooth: true, b: 0.7 }); if (eye) k.gem(12 + s * 3.8, 11.6, 1.5, eye); } k.poly([[12, 13], [13.5, 16], [10.5, 16]], dark, { b: -5 });
    for (const x of [8.8, 10.4, 12, 13.6, 15.2]) k.carve([[x, 18], [x, 20.6]], -2.6, 0); k.carve([[8.8, 18], [15.4, 18]], -1.6, 0); if (!o.g) k.carve([[14, 2.6], [15.4, 5], [14.4, 7]], -2); else { k.tube([[4.4, 7, 0.8], [12, 4.4, 0.9], [19.6, 7, 0.8]], of('topaz', 'metal'), { smooth: true }); k.gem(12, 4.4, 1.2, gemOf('sapphire')); }
  } },
  vase: { a: 'gilded', paint: urn },
  signpost: { paint(k, o) {
    const m = o.p; if (o.id === 'waymarker') { k.poly([[6, 22.6], [5, 9], [7.4, 3.6], [12, 1.6], [16.8, 3.8], [19, 9.4], [18, 22.6]], m, { round: 2.8 }); k.tube([[8.4, 11, 0.7], [15, 11, 0.7]], m, { b: -3 }); k.tube([[12.6, 8.4, 0.7], [15.4, 11, 0.7], [12.6, 13.6, 0.7]], m, { b: -3 }); k.blob([[4, 21], [8, 19.6], [7, 23], [4, 23]], of('green', 'plant'), { round: 1 }); k.blob([[15, 5], [17.6, 5], [18.6, 9.4], [16.6, 8]], of('green', 'plant'), { round: 1 }); return; }
    k.tube([[11.4, 2, 1.25], [11.4, 22.6, 1.35]], m); k.poly([[3.4, 4.4], [18, 3.6], [21.8, 6.6], [18, 9.4], [3.4, 9.2]], m, { round: 1, b: 0.4 }); k.poly([[19.4, 11.6], [6, 11], [2.4, 13.6], [6, 16.6], [19.4, 16]], m, { round: 1, b: 0.2 }); for (const [a, b] of [[[6, 6.6], [15.4, 6.4]], [[7, 13.8], [16.4, 13.6]]] as const) for (let i = 0; i < 3; i++) { const x = a[0] + ((b[0] - a[0]) * i) / 3; k.carve([[x, a[1]], [x + 1.8, a[1]]], -2.6, 0); } for (const y of [5.4, 13]) k.dot(11, y - 0.4, iron, 5, k.big); k.blob([[7, 22.4], [9, 19.8], [14, 20], [16, 22.6]], of('green', 'plant'), { round: 1.2 });
  } },
  flag: { s: 'timber', paint(k, o) {
    k.tube([[4.6, 22.6, 0.95], [4.6, 2.4, 0.85]], o.s); k.ball(4.6, 2, 1.4, 1.4, o.g ? gold : of('copper')); const m = of(o.p.r === 'ember' ? 'red' : o.p.r, 'cloth'), top: Pt[] = [[5.4, 3.4], [10, 5], [15, 4], [22.2, 8.4]], low: Pt[] = [[15, 12.6], [10, 14], [5.4, 13.4]]; k.blob([...top, ...low], m, { n: [-0.1, 0] }); k.carve([[9.4, 5], [9, 13.6]], -1.4, 0); k.carve([[10.4, 5.4], [10, 13.6]], 1, 0); k.carve([[15, 4.6], [14.6, 12.4]], -1.2, 0);
    if (o.g) { k.flame(11, 11.8, 4, 6, 'fire', 1); k.tube([[5.6, 12.8, 0.5], [10, 13.4, 0.5], [15, 12, 0.5], [21, 8.6, 0.42]], gold, { smooth: true }); } else k.poly([[10.6, 6.8], [12.8, 9.2], [10.6, 11.6], [8.4, 9.2]], of('white', 'wax'), { round: 0.8 });
  } },
};
