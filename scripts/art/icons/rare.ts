/** Weapons found, not made (T-065, redrawn in T-175). Each is one of a kind, so each has a drawing of its own. */
import { D, blade } from './blade.ts';
import { of, type Item, type Template } from './core.ts';
import { VOID } from './iso.ts';
import type { Icon, M, Pt, Pt3 } from './sculpt.ts';

const P3 = (p: Pt, r: number): Pt3 => [p[0], p[1], r];
const dark: M = VOID, gold = of('gilded'), iron = of('iron'), hide = of('leather'), silver = of('silver');
const taper = (w: number, from = 0): ((t: number) => Pt) => (t) => { const k = t < from ? w : w * (1 - (t - from) / (1 - from)); return [k, k]; };

/** A grip from s0 to s1 with its winding. */
function grip(k: Icon, s0: number, s1: number, m: M = hide, r = 0.85): void {
  k.tube([P3(D(s0), r), P3(D(s1), r)], m, { b: -0.2 });
  for (let s = s0 + 0.8; s < s1 - 0.2; s += k.big ? 0.9 : 1.5) k.carve([D(s - 0.4, -r), D(s + 0.4, r)], -1.3, 0);
}
/** A crossguard at s, reaching `w` to each side; `bow` bends its arms toward the point. */
const guard = (k: Icon, s: number, w: number, m: M, bow = 0, r = 0.85): void => k.tube([P3(D(s + bow, -w), r * 0.65), P3(D(s + bow * 0.3, -w * 0.55), r), P3(D(s), r * 1.2), P3(D(s + bow * 0.3, w * 0.55), r), P3(D(s + bow, w), r * 0.65)], m, { smooth: true });
/** A pole the whole way across. */
function pole(k: Icon, to: number, m: M, bands: M | null, r = 0.8): void {
  k.tube([P3(D(0.6), r), P3(D(to), r)], m);
  if (bands) for (const s of [0.8, 7.4, 11.6]) k.tube([P3(D(s), r + 0.35), P3(D(s + 0.8), r + 0.35)], bands);
}
const chain = (k: Icon, pts: readonly Pt[]): void => pts.forEach(([x, y], i) => (i % 2 ? k.ball(x, y, 0.75, 0.75, iron) : k.ring(x, y, 0.95, 0.95, 0.75, iron)));

function dagger(k: Icon, o: Item): void {
  switch (o.id) {
    case 'vigil-knife': // Broad and practical, a watch flame in its guard.
      blade(k, D(9), D(23.4), 2.6, o); grip(k, 2.6, 8.6, of('red')); guard(k, 8.8, 4.2, iron, -1.2); k.ball(...D(1.8), 1.6, 1.6, iron); k.gem(...D(8.9), 1.3, o.a); return;
    case 'aldrics-mercy': // A stiletto of three narrow planes: made to end, not to fight.
      k.blade(D(8.6), D(26.4), taper(1.55, 0.1), of('silver')); k.carve([D(9.4), D(24)], 1.4, 0);
      for (const s of [-1, 1]) k.tube([P3(D(8.2), 0.9), P3(D(9.6, s * 2.8), 0.85), P3(D(8.2, s * 4.6), 0.75), P3(D(6.8, s * 3.6), 0.45)], gold, { smooth: true });
      grip(k, 2.4, 8, of('white')); k.ball(...D(1.4), 1.9, 1.9, gold); k.gem(...D(1.4), 1, o.a); k.gem(...D(8.4), 1.3, o.a); return;
    case 'gatewarden-shiv': // One splinter of the gate, its lower end bound in hide.
      k.poly([D(7, -1.4), D(12, -2.6), D(17, -2.2), D(21, -2.8), D(25.6, -0.2), D(20, 1.2), D(17.4, 2.6), D(13, 1.8), D(9.6, 2.8), D(7, 1.4)], o.p, { round: 1.8 }); k.carve([D(9, 0.2), D(16, -0.6), D(24, -0.4)], 1.8, 0);
      k.tube([P3(D(1.6), 1), P3(D(8.6), 1.35)], hide); for (const s of [2.6, 4.2, 5.8, 7.4]) k.carve([D(s - 0.7, -1.5), D(s + 0.7, 1.5)], -1.6, 0);
      k.tube([P3(D(3, 1), 0.5), P3(D(1.6, 3.4), 0.5), P3(D(3.2, 5), 0.42)], hide, { smooth: true }); k.gem(...D(9.6), 1.2, o.a); return;
    default: // The fang: curved, with its root still on.
      k.one(() => k.tube([P3(D(7), 2), P3(D(13, -1.4), 2), P3(D(19, -1), 1.5), P3(D(24.4, 1.8), 0.5)], o.p, { smooth: true }));
      k.carve([D(9, -0.8), D(14, -2), D(19, -1.6)], 0.9, 0); k.carve([D(8, 1), D(10.6, 0.4)], -1.6);
      grip(k, 1.4, 7, hide, 1.05); for (const s of [-1.3, 1.3]) k.ball(...D(1, s), 1.35, 1.35, o.p); k.tube([P3(D(7, -2.4), 0.7), P3(D(7, 2.4), 0.7)], of('soil', 'leather'));
  }
}

function greatsword(k: Icon, o: Item): void {
  const from = 8.4, to = 28.4;
  switch (o.id) {
    case 'oath-of-the-last-flame': // Still burning along both its edges.
      for (const [s, t] of [[11, -3], [14, 3], [17, -3], [20, 2.8], [23, -2.2]] as const) { const [x, y] = D(s, t); k.flame(x, y + 0.6, 2.6, 3.4, 'fire', s); }
      blade(k, D(from), D(to), 2.9, o); k.runes(D(10), D(22), k.big ? 7 : 4, of('fire'), 6);
      grip(k, 2, 7.6, of('red')); guard(k, 8, 5.2, gold, 2.4, 1); k.ball(...D(1), 1.7, 1.7, gold); k.gem(...D(8.2), 1.5, o.a); return;
    case 'sunbreaker': { // The sun rises out of its guard.
      blade(k, D(from + 1), D(to), 2.7, o);
      for (let i = -3; i <= 3; i++) { const a = i * 0.42; k.blade(D(8), D(8 + Math.cos(a) * 5.6, Math.sin(a) * 5.6), taper(1), of('topaz', 'metal')); }
      guard(k, 7.6, 5, o.p, -1.6, 1); grip(k, 2, 7); k.ball(...D(8), 2.4, 2.4, o.p); k.gem(...D(8), 1.6, o.a); k.ball(...D(1), 1.6, 1.6, o.p); return;
    }
    case 'barrow-kings-blade': // Moss and roots have had it for a thousand years.
      k.blade(D(from), D(27.4), (t) => { const w = t > 0.93 ? 2.2 : 3; return [w * (t > 0.44 && t < 0.52 ? 0.62 : 1), w * (t > 0.7 && t < 0.77 ? 0.55 : 1)]; }, o.p, { fuller: 0.6, to: 0.66 });
      k.runes(D(11), D(21), k.big ? 6 : 3, of('green', 'plant'), 5); for (const [s, t] of [[12, -2.4], [13.2, -2], [22, 2.2], [17.6, -2.6]] as const) k.dot(...D(s, t), of('green', 'plant'), 4);
      grip(k, 1.8, 7.8, o.s); guard(k, 8, 4.8, o.p, 0, 1.2); k.ball(...D(0.9), 1.7, 1.7, o.p); return;
    default: // Gatesworn: two edges with the light of the gate held between them.
      k.one(() => { for (const s of [-1, 1]) k.blade(D(from, s * 1.7), D(26.6, s * 0.7), (t) => [1.3 * (1 - t * 0.3), 1.3 * (1 - t * 0.3)], o.p); k.blade(D(23.4), D(28.4), taper(2.2), o.p); });
      k.tube([P3(D(9.4), 0.5), P3(D(23.6), 0.5)], of('glass', 'ice')); for (const s of [12.4, 16.4, 20.4]) k.tube([P3(D(s, -1.6), 0.5), P3(D(s, 1.6), 0.5)], o.p);
      grip(k, 2, 7.6, o.s); k.poly([D(6.8, -5), D(9.6, -5.6), D(9, 0), D(9.6, 5.6), D(6.8, 5)], silver, { round: 1.1 }); k.gem(...D(8.2), 1.5, o.a); k.ball(...D(1), 1.6, 1.6, silver); k.gem(...D(1), 0.8, o.a);
  }
}

function rapier(k: Icon, o: Item): void {
  const cup = (m: M) => { k.ball(...D(8.6), 3.4, 3.4, m, { keep: (x, y) => (x - D(8)[0]) - (y - D(8)[1]) > -0.4 }); };
  if (o.id === 'crimson-edict') {
    k.blade(D(8), D(28.2), taper(1.15, 0.2), o.p); k.runes(D(11), D(22), k.big ? 6 : 3, gold, 6);
    k.one(() => { for (const s of [-1, 1]) k.tube([P3(D(8.8), 0.8), P3(D(9, s * 3.4), 0.7), P3(D(6, s * 4), 0.6), P3(D(2.4, s * 1.4), 0.5)], gold, { smooth: true }); }); grip(k, 2, 8);
    // A decree still pinned to it.
    k.poly([D(13.4, 0.6), D(17, 0.6), D(16.6, 5.4), D(15.6, 4.6), D(14.6, 5.8), D(13.6, 4.8)], of('parchment'), { n: [0.1, -0.1] }); k.carve([D(14.2, 2.2), D(16.4, 2.2)], -2); k.carve([D(14.2, 3.6), D(16, 3.6)], -2); k.ball(...D(15.2, 1), 0.8, 0.8, of('red', 'wax'));
    k.gem(...D(8.6), 1.3, o.a); k.ball(...D(1.4), 1.3, 1.3, gold); return;
  }
  if (o.id === 'sentinels-sting') { // Plain and stiff, with a shell to hide the hand.
    k.blade(D(8), D(28), taper(1.35, 0.5), o.p); cup(o.p); k.tube([P3(D(7.8, -4.6), 0.7), P3(D(7.8, 4.6), 0.7)], of('copper')); grip(k, 2, 7.4, of('red')); k.tube([P3(D(7.6, 3.4), 0.55), P3(D(4.6, 3.6), 0.55), P3(D(1.8, 1), 0.55)], of('copper'), { smooth: true }); k.ball(...D(1.2), 1.4, 1.4, of('copper')); return;
  }
  // The courtier's needle: a hilt like a bramble in flower.
  k.blade(D(8), D(28.4), taper(0.95, 0.4), o.p);
  k.one(() => { k.ring(...D(7.6), 3.7, 3.7, 0.9, o.p); k.tube([P3(D(9.6, 3), 0.6), P3(D(6, 4.4), 0.6), P3(D(2, 1.2), 0.6)], o.p, { smooth: true }); }); k.tube([P3(D(8.8, -3.4), 0.5), P3(D(10.8, -5), 0.8)], o.p); k.tube([P3(D(8.8, 3.4), 0.5), P3(D(10.8, 5), 0.8)], o.p);
  grip(k, 2, 7.4, o.s); k.gem(...D(8.4), 1.5, o.a); k.ball(...D(1.2), 1.4, 1.4, o.p); k.gem(...D(1.2), 0.75, o.a);
}

/** The great curved edge of a scythe: from the head of its pole over to the left and down. */
function reap(k: Icon, m: M, w: number, tip: Pt, back = 0): void {
  const outer: Pt[] = [[20.6, 4.6], [16, 1.8], [10, 1.7], [4.8, 4.4], tip], inner: Pt[] = [[5.8, 6.6 + back], [10.4, 4 + w * 0.5], [15.4, 4 + w * 0.8], [19.4, 6.4 + w * 0.4]];
  k.blob([...outer, ...inner], m, { round: 1.5, n: [-0.3, -0.3] });
}
function scythe(k: Icon, o: Item): void {
  const shaft: Pt3[] = [[5, 22.4, 0.85], [9.4, 18.2, 0.9], [12.4, 13, 0.95], [16.6, 8.6, 0.95], [20, 4.2, 0.95]];
  if (o.id === 'the-long-forgetting') {
    k.tube(shaft, o.s, { smooth: true }); for (const [x, y] of [[7.6, 20], [11, 15.6], [14.6, 10.6]] as const) k.ball(x, y, 1.4, 1.2, o.s);
    reap(k, o.p, 2.4, [1.6, 11.6], 0.8); k.carve([[17, 4], [11, 3.4], [5.8, 5.6], [2.6, 10]], 2, 0);
    k.ball(20, 4.8, 2.6, 2.7, o.s, { b: 0.3 }); for (const s of [-1, 1]) k.ball(20 + s * 1, 5, 0.65, 0.7, dark, { b: -5 });
    for (const [x, y, r] of [[4.4, 14, 1], [3, 17, 0.7], [7, 11.4, 0.8]] as const) k.ball(x, y, r, r * 1.3, o.a); return;
  }
  if (o.id === 'harvest-of-ash') {
    k.tube(shaft, o.s, { smooth: true }); reap(k, silver, 1.6, [1.8, 10.4]); for (const [x, y] of [[14, 5.4], [9.4, 5], [5.8, 7]] as const) k.flame(x, y + 2, 2.4, 3, 'fire', x);
    k.tube([[18, 6.6, 1.5], [20.8, 4, 1.5]], iron); k.gem(19.4, 5.3, 1.2, of('ruby')); k.tube([[8.4, 17.6, 0.6], [6.4, 15.6, 0.7]], o.s); return;
  }
  k.tube(shaft, o.s, { smooth: true }); reap(k, o.p, 2, [2, 11]);
  for (const [x, y] of [[15.6, 4], [12.4, 3.4], [9.2, 3.9]] as const) k.carve([[x, y - 1], [x - 0.6, y + 1.4]], -1.6); // Vertebrae, wired in a row.
  k.tube([[17.8, 7, 1.4], [20.6, 4, 1.4]], hide); k.carve([[17.6, 5], [20, 7]], -1.4, 0); k.tube([[9.6, 17.6, 0.6], [7.2, 15.6, 0.75]], o.s);
}
function sickle(k: Icon, o: Item): void {
  const moon = (m: M, thin: number) => k.poly(Array.from({ length: 25 }, (_, i): Pt => { const a = 2.35 - (i / 24) * 4.9; return [12.4 + Math.cos(a) * 8.6, 9.6 + Math.sin(a) * 8.2]; }).concat(Array.from({ length: 25 }, (_, i): Pt => { const a = -2.4 + (i / 24) * 4.4; return [12.4 - thin * 0.3 + Math.cos(a) * (8.6 - thin * Math.sin((i / 24) * Math.PI) - 0.2), 9.6 + Math.sin(a) * (8.2 - thin * Math.sin((i / 24) * Math.PI) - 0.2)]; })), m, { round: 1.5, n: [0.2, -0.3] });
  if (o.id === 'silent-bell-crescent') { // A crescent moon with a bell that does not ring.
    moon(o.p, 3.6); k.tube([[3.4, 21.6, 1], [8, 15, 1]], o.s); for (const t of [0.25, 0.5, 0.75]) k.carve([[2.6 + 4.6 * t, 20.2 - 6.6 * t], [4.6 + 4.6 * t, 21.6 - 6.6 * t]], -1.4, 0);
    k.ball(8.4, 14.8, 1.7, 1.7, gold); k.tube([[11.6, 4.2, 0.42], [11.6, 7, 0.42]], gold); k.lathe(11.6, [[6.6, 0.8], [8, 1.7], [10, 2], [11, 2.8]], gold); k.ball(11.6, 11.6, 0.8, 0.8, o.a); k.ball(3, 22, 1.2, 1.2, gold); return;
  }
  if (o.id === 'standing-stone-sickle') { moon(o.p, 4.6); k.runes([19.6, 5], [19.6, 13], k.big ? 4 : 3, of('soul'), 6); k.carve([[12, 2], [13.4, 4.4]], -1.6); k.tube([[3, 21.8, 1.3], [8.6, 14.8, 1.3]], o.s); for (const t of [0.2, 0.45, 0.7]) k.carve([[2.4 + 5 * t, 20 - 6 * t], [4.8 + 5 * t, 22 - 6 * t]], -1.6, 0); k.tube([[7.2, 14, 0.8], [9.8, 16, 0.8]], of('parchment')); return; }
  // The gravedigger's crook: a hook of iron, rust in its bend, on a long handle.
  k.tube([[2.6, 22.2, 1], [13, 11, 1]], o.s); k.one(() => { k.tube([[12, 12, 1.4], [16.6, 8.6, 1.5], [18.8, 4.8, 1.7], [15, 2, 1.6], [9.6, 3.2, 1.2], [6.8, 7, 0.45]], o.p, { smooth: true }); });
  k.carve([[17, 7.6], [18.4, 4.8], [15.4, 2.8]], 1.2, 0); k.tube([[10.8, 12.4, 1.3], [13.4, 11, 1.35]], of('copper')); k.tube([[4, 20.4, 1.2], [6.6, 17.6, 1.2]], hide); k.carve([[4.2, 18.6], [6, 20.4]], -1.4, 0);
}

function staff(k: Icon, o: Item): void {
  const [x, y] = D(23);
  switch (o.id) {
    case 'first-flame-staff': // Roots closed round a fire that has never gone out.
      k.tube([P3(D(0.6), 0.9), P3(D(8, 0.5), 1), P3(D(14, -0.4), 1.1), P3(D(19), 1.2)], o.s, { smooth: true });
      k.ball(x, y, 3.4, 3.4, of('fire', 'soul'), { b: 0.6 }); k.flame(x, y + 1.8, 5.6, 7, 'fire', 4);
      for (const s of [-1, 0.1, 1]) k.tube([P3(D(17.6), 1), P3(D(20.4, s * 4.4), 0.95), P3(D(24.6, s * 4.4), 0.75), P3(D(27, s * 2), 0.42)], o.s, { smooth: true }); return;
    case 'radiant-sceptre': { // Short, white and gold: a thing to be bowed to.
      k.tube([P3(D(1.4), 0.95), P3(D(18), 0.95)], of('white', 'wax')); for (const s of [1.4, 7, 12.4, 17]) k.tube([P3(D(s), 1.5), P3(D(s + 1), 1.5)], o.p);
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, R = i % 2 ? 5.2 : 6.8; k.blade([x - 0.6, y + 0.6], [x - 0.6 + Math.cos(a) * R, y + 0.6 + Math.sin(a) * R], taper(1.2), o.p); } k.ball(x - 0.6, y + 0.6, 3.4, 3.4, o.p); k.gem(x - 0.6, y + 0.6, 2.3, o.a); return;
    }
    case 'deepvein-staff': // A length of basalt with the vein still running in it.
      k.tube([P3(D(0.6), 1), P3(D(18.6), 1.3)], o.s); k.carve([D(1.6, 0.4), D(5, -0.5), D(9, 0.5), D(13, -0.5), D(18, 0.4)], 3.4, 0); for (const s of [4, 11]) k.tube([P3(D(s), 1.6), P3(D(s + 1), 1.7)], o.p);
      for (const [t, l, w] of [[-3.6, 23, 1.4], [3.6, 23.4, 1.4], [0, 28, 2.4]] as const) k.blade(D(18, t * 0.4), D(l, t), taper(w, 0.6), of('diamond', 'crystal')); k.poly([D(16.8, -2.6), D(20, -3.4), D(19.4, 0), D(20, 3.4), D(16.8, 2.6)], o.p, { round: 1.2 }); return;
    default: // The cloister's crook, green with age, a lamp in its curl.
      k.tube([P3(D(0.6), 0.85), P3(D(17), 0.95)], o.s); k.tube([P3(D(16), 1.2), P3(D(20, -1), 1.15), P3(D(25, -2.6), 1.1), P3(D(27, 1), 1.05), P3(D(24.6, 4), 0.95), P3(D(21.4, 2.8), 0.7), P3(D(21.8, 1), 0.5)], o.p, { smooth: true });
      for (const s of [15.6, 8]) k.tube([P3(D(s), 1.45), P3(D(s + 1.2), 1.45)], o.p); k.gem(...D(23.4, 0.6), 1.5, o.a); k.poly([D(14.6, 1), D(13.6, 4), D(12, 2.6)], of('green', 'plant'), { round: 0.8 });
  }
}
function wand(k: Icon, o: Item): void {
  switch (o.id) {
    case 'wisp-wand':
      k.tube([P3(D(3), 1.05), P3(D(18), 0.6)], of('white', 'wax')); for (const s of [2.6, 7.4]) k.tube([P3(D(s), 1.5), P3(D(s + 1.4), 1.4)], o.p); k.tube([P3(D(16.6), 1), P3(D(19, -2.6), 0.7), P3(D(22, -3), 0.42)], o.p, { smooth: true }); k.tube([P3(D(16.6), 1), P3(D(19, 2.6), 0.7), P3(D(22, 3), 0.42)], o.p, { smooth: true });
      k.ball(...D(21.6), 2.2, 2.2, o.a, { b: 1.2 }); k.tube([P3(D(22), 1), P3(D(24, -1.4), 0.8), P3(D(26, 0.4), 0.45)], o.a, { smooth: true, b: 1 }); for (const [s, t] of [[25, 4], [18.4, 5], [23.4, -5.4]] as const) k.dot(...D(s, t), o.a, 5, k.big); return;
    case 'crowcall-wand': { // A crow's skull on an iron rod, feathers below it.
      k.tube([P3(D(1.6), 1), P3(D(17), 0.75)], o.p); grip(k, 2, 7.6, hide, 1.15);
      for (const [t, l] of [[2.2, 10.6], [3.4, 13]] as const) k.poly([D(16.4, 0.6), D(l + 1.6, t - 0.4), D(l - 2, t + 1.4), D(l + 0.8, t + 1.6)], of('basalt', 'cloth'), { round: 0.9 });
      const [x, y] = D(20.6); k.ball(x, y, 3, 2.7, of('bone')); k.poly([[x - 0.6, y - 2.4], [x - 4.6, y - 1.4], [x - 8, y + 2], [x - 3.8, y + 1.2], [x - 1, y + 2]], of('bone'), { round: 1.1 }); k.ball(x - 0.4, y - 0.4, 0.95, 1, dark, { b: -5 }); k.dot(x - 0.6, y - 0.6, o.a, 5, k.big); return;
    }
    case 'radiance-splinter': // One long splinter of the false light, caged in gold.
      k.blade(D(8.4), D(27.4), taper(2, 0.3), o.p); grip(k, 2.4, 8, hide, 1); for (const s of [-1, 1]) k.tube([P3(D(8), 1.1), P3(D(11, s * 3.4), 0.75), P3(D(15.4, s * 2.6), 0.6), P3(D(18, s * 0.8), 0.42)], gold, { smooth: true }); k.ball(...D(1.8), 1.4, 1.4, gold); k.gem(...D(8.6), 1.5, o.a); return;
    default: // Kindling: a green stick with its end alight.
      k.tube([P3(D(1.6), 1.1), P3(D(8, 0.6), 0.95), P3(D(13, -0.5), 0.95), P3(D(20.4), 0.7)], o.p, { smooth: true }); k.tube([P3(D(10), 0.8), P3(D(12.4, 2.8), 0.42)], o.p); k.poly([D(12, 2.4), D(15, 3), D(13.4, 5)], of('green', 'plant'), { round: 0.8 }); grip(k, 2.4, 7, hide, 1.2);
      k.flame(...D(20.6), 4.6, 6, 'fire', 2); for (const [s, t] of [[26, 3], [23, -5.4]] as const) k.dot(...D(s, t), of('fire'), 4, k.big);
  }
}

function crossbow(k: Icon, o: Item): void {
  const id = o.id, m = o.p, tier = id === 'gatebreaker-arbalest' ? 3 : id === 'dawn-repeater' ? 2 : id === 'royal-arbalest' ? 1 : 0, stock = tier === 3 ? of('basalt', 'metal') : tier === 2 ? of('white', 'wax') : of('timber');
  const w = tier === 3 ? 10 : 9;
  k.tube([P3(D(13.4), 0.42), P3(D(18.4, -w + 0.4), 0.42)], of('parchment')); k.tube([P3(D(13.4), 0.42), P3(D(18.4, w - 0.4), 0.42)], of('parchment'));
  k.poly([D(1, -2), D(6, -1.9), D(9, -1.2), D(23.6, -1.2), D(23.6, 1.2), D(9, 1.2), D(6.4, 2), D(1, 3.6)], stock, { round: 1.2, grain: -Math.PI / 4 });
  k.tube([P3(D(7.6, 1), 0.55), P3(D(8.4, 3.6), 0.55), P3(D(11, 3.4), 0.45)], iron, { smooth: true });
  k.tube([P3(D(17.4, -w), 0.55), P3(D(20.4, -w * 0.62), 1.1), P3(D(22, 0), 1.45), P3(D(20.4, w * 0.62), 1.1), P3(D(17.4, w), 0.55)], m, { smooth: true });
  k.tube([P3(D(10.6), 0.5), P3(D(24), 0.5)], of('timber'), { b: 0.8 }); k.blade(D(23.6), D(28), (t) => { const q = t < 0.2 ? 0.7 + t * 4 : 1.5 * (1 - (t - 0.2) / 0.8); return [q, q]; }, tier === 3 ? of('glass', 'ice') : iron);
  for (const s of [-1, 1]) k.poly([D(11, s * 0.4), D(13.6, s * 0.4), D(12.4, s * 1.7), D(9.8, s * 1.7)], of(tier === 2 ? 'topaz' : tier === 3 ? 'violet' : 'red', 'cloth'));
  if (tier) { const f = tier === 2 ? gold : tier === 3 ? silver : gold; for (const s of [-1, 1]) k.ball(...D(17.4, s * w), 1.2, 1.2, f); k.tube([P3(D(20.6), 1.7), P3(D(22.4), 1.7)], f); if (tier > 1) k.gem(...D(5, 0.3), 1.4, tier === 3 ? of('diamond') : o.a); }
  if (tier === 2) { k.poly([D(14, -3), D(18.4, -3), D(18.4, 3), D(14, 3)], gold, { round: 1.2 }); k.carve([D(15, -2), D(17.6, -2), D(17.6, 2), D(15, 2), D(15, -2)], -1.6); }
  if (tier === 3) for (const s of [-1, 1]) k.blade(D(20.6, s * 5), D(24.4, s * 6.4), taper(1.1), m);
}

function flail(k: Icon, o: Item): void {
  if (o.id === 'bellclapper') { // The clapper itself, still on its yoke.
    k.tube([[3, 21.4, 1.05], [11.6, 10, 1.05]], of('timber')); k.tube([[4, 20, 1.3], [6.8, 16.4, 1.3]], hide); k.tube([[8, 9, 1.1], [14.6, 11.6, 1.1]], gold); chain(k, [[14.8, 9.4], [15.6, 7.6], [16.4, 9.4]]);
    k.tube([[16.6, 9.6, 1], [17.4, 15, 1.2]], o.p); k.ball(17.6, 17.6, 4.4, 4.6, o.p); k.ring(17.6, 17.4, 4.1, 1.4, 0.8, gold, { a0: 0, a1: Math.PI }); k.gem(17.6, 21.2, 1, o.a); k.ball(3, 21.6, 1.3, 1.3, gold); return;
  }
  if (o.id === 'shuttered-heart') {
    k.tube([[3, 21.6, 1.05], [10, 9.6, 1.05]], of('basalt', 'metal')); for (const t of [0.15, 0.4]) k.tube([[3 + 7 * t, 21.6 - 12 * t, 1.5], [3.4 + 7 * t, 20.8 - 12 * t, 1.5]], gold); chain(k, [[10.8, 7.6], [12.6, 6.2], [14.4, 7]]);
    k.blob([[15.6, 9.4], [18, 8], [21.6, 9.4], [22, 13.4], [19, 18], [16, 20.6], [13.2, 17.4], [11, 13], [11.8, 9.4], [14, 8.4]], o.p, { round: 4 });
    for (const y of [11.6, 14.8]) k.tube([[10.8, y, 0.75], [16.4, y + 1.4, 0.85], [22, y, 0.75]], of('basalt', 'metal'), { smooth: true }); k.rect(14.8, 11.6, 3.4, 3.8, gold, { round: 1 }); k.dot(16, 13, dark, 0); k.ball(3, 21.8, 1.3, 1.3, gold); k.glint(13.6, 10); return;
  }
  // The penitent's: three knotted thongs, each with its iron.
  k.tube([[3, 21.4, 1.05], [10.4, 11, 1]], of('timber')); for (const t of [0.2, 0.42, 0.64]) k.carve([[2.2 + 7.4 * t, 20.2 - 10.4 * t], [4.4 + 7.4 * t, 21.8 - 10.4 * t]], -1.6, 0); k.tube([[9.6, 12, 1.35], [11, 10, 1.35]], o.p);
  chain(k, [[11.6, 8.2], [12.6, 6.2], [14.4, 5.2], [16, 6]]); k.ball(17.4, 11.4, 3.9, 3.9, o.p);
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; k.blade([17.4 + Math.cos(a) * 3, 11.4 + Math.sin(a) * 3], [17.4 + Math.cos(a) * 6.2, 11.4 + Math.sin(a) * 6.2], taper(1.1), o.p); } k.ball(17.4, 11.4, 3.2, 3.2, o.p); k.glint(16.2, 10); k.ball(3, 21.6, 1.2, 1.2, o.p);
}

function mace(k: Icon, o: Item): void {
  switch (o.id) {
    case 'crowns-answer': { // A crown on a stick, and nothing gentle about it.
      k.tube([P3(D(1), 1), P3(D(17), 1.05)], of('red', 'wax')); for (const s of [1, 7.6, 13.6]) k.tube([P3(D(s), 1.6), P3(D(s + 1.2), 1.6)], o.p);
      for (const t of [-4.4, -2.2, 0, 2.2, 4.4]) { k.blade(D(20, t * 0.8), D(27 - Math.abs(t) * 0.5, t * 1.15), taper(1.35), o.p); k.ball(...D(26.6 - Math.abs(t) * 0.5, t * 1.12), 0.8, 0.8, of('ruby')); }
      k.poly([D(16.4, -3), D(21.6, -5.2), D(22.6, 0), D(21.6, 5.2), D(16.4, 3)], o.p, { round: 2 }); k.gem(...D(19.6), 1.8, o.a); for (const t of [-3.2, 3.2]) k.gem(...D(20, t), 0.9, of('sapphire')); return;
    }
    case 'cairn-breaker': // A boulder with a fire at its heart.
      k.tube([P3(D(0.8), 1.05), P3(D(18), 1.15)], of('timber')); grip(k, 1.6, 6, hide, 1.3); k.poly([D(15, -4.4), D(18.6, -6.4), D(23.4, -5.4), D(26.4, -1), D(25.6, 3.6), D(21.4, 6.2), D(16.6, 5), D(14.4, 1)], o.p, { round: 3.4 });
      for (const l of [[D(16, 0), D(19, -1), D(20.6, 1.4), D(24.6, 0.4)], [D(19, -1), D(20.4, -5)], [D(20.6, 1.4), D(19.4, 5)]]) for (let i = 0; i < l.length - 1; i++) k.tube([P3(l[i], 0.42), P3(l[i + 1], 0.42)], of('fire', 'metal'), { b: 1.6 }); k.tube([P3(D(14.4, -2), 0.8), P3(D(14.4, 2), 0.8)], hide); return;
    case 'marrowmaul': // A thighbone, and a jaw's worth of teeth in its head.
      k.tube([P3(D(1.6), 1.4), P3(D(9), 1.15), P3(D(18), 1.7)], o.p); for (const t of [-1.5, 1.5]) k.ball(...D(1, t), 1.75, 1.75, o.p); grip(k, 4, 10, hide, 1.4);
      for (const t of [-2.7, 2.7]) k.ball(...D(20.8, t), 3.6, 3.4, o.p, { b: 0.2 }); for (const [s, t] of [[23.4, -4.6], [24.4, -1.6], [24.4, 1.6], [23.4, 4.6]] as const) k.blade(D(s, t), D(s + 2.8, t * 1.25), taper(1), o.p); k.tube([P3(D(17.4, -2.6), 0.7), P3(D(17.4, 2.6), 0.7)], of('parchment')); return;
    default: // The knell: a bell of stone.
      k.tube([P3(D(0.8), 1), P3(D(17), 1.05)], of('timber')); grip(k, 1.4, 6.4, hide, 1.25); k.poly([D(14.6, -2.2), D(17, -4), D(22, -4.4), D(24.6, -6), D(26, -5), D(26, 5), D(24.6, 6), D(22, 4.4), D(17, 4), D(14.6, 2.2)], o.p, { round: 2.4 });
      k.tube([P3(D(23.4, -5), 0.6), P3(D(23.4, 5), 0.6)], of('copper')); k.tube([P3(D(17, -3.8), 0.5), P3(D(17, 3.8), 0.5)], of('copper')); k.runes(D(20, -3), D(20, 3), 3, of('copper'), 5); k.ball(...D(0.8), 1.4, 1.4, of('copper'));
  }
}

function halberd(k: Icon, o: Item): void {
  const ob = o.id === 'gateward', royal = o.id === 'kingsguard-poleaxe', f = royal || ob ? gold : of('copper');
  pole(k, 21, ob ? of('basalt', 'metal') : of('timber'), royal || ob ? gold : null);
  k.blade(D(20), D(28.2), taper(1.5, 0.2), o.p);
  if (ob) k.poly([D(15, -0.6), D(13, -5.4), D(16.6, -4.6), D(17.6, -8.4), D(20.4, -5.6), D(24, -7.4), D(22, -0.6)], o.p, { round: 1.4 });
  else k.blob([D(15.8, -0.5), D(14.4, -4), D(12.6, -6.6), D(18, -8), D(23.6, -6.4), D(21.6, -3.4), D(21.4, -0.5)], o.p, { round: 1.5, n: [-0.25, -0.2] });
  if (!ob) k.carve([D(13.8, -6), D(18, -7), D(22.6, -5.8)], 1.2, 0);
  k.tube([P3(D(18.6, 0.6), 1.2), P3(D(18.6, 4), 0.9), P3(D(16.4, 6.2), 0.42)], o.p, { smooth: true });
  k.tube([P3(D(15.4), 1.35), P3(D(21), 1.35)], f); if (royal || ob) k.gem(...D(18.4), 1.2, o.a);
  if (royal) k.poly([D(14.4, 0.4), D(12.4, 3.4), D(9.6, 2.6), D(10.6, 1.8), D(8.6, 1), D(13.6, -0.6)], of('red'), { round: 1 });
}
function glaive(k: Icon, o: Item): void {
  const ember = o.id === 'emberwake', thorn = o.id === 'thornreach';
  pole(k, 14.4, of('timber'), thorn ? null : ember ? iron : gold);
  if (ember) for (const [s, t] of [[15, -4.6], [19, -5], [23, -4]] as const) { const [x, y] = D(s, t); k.flame(x, y + 1.6, 2.6, 3.6, 'fire', s); }
  k.poly([D(13.4, 1), D(14.6, -2.6), D(18, -4), D(22.4, -3.8), D(25.6, -1.6), D(28, 2.4), D(24, 1.4), D(19, 1.2)], thorn ? of('green', 'metal') : o.p, { round: 1.5, n: [-0.3, -0.28] });
  k.carve([D(15, -1.8), D(18.4, -2.9), D(22.4, -2.8), D(25.6, -0.8)], 1.6, 0);
  if (thorn) { k.tube([P3(D(3, -0.8), 0.55), P3(D(6, 1), 0.55), P3(D(9, -1), 0.55), P3(D(12, 1), 0.55), P3(D(15, -0.4), 0.55), P3(D(18, 0.8), 0.42)], of('green', 'plant'), { smooth: true }); for (const [s, t] of [[5, 2], [8.4, -2.2], [11.4, 2.2]] as const) k.poly([D(s, t * 0.5), D(s + 2, t), D(s + 0.4, t * 1.5)], of('green', 'plant'), { b: 0.8 }); k.ball(...D(16, 0), 1.2, 1.2, of('red', 'wax')); }
  k.tube([P3(D(12.4), 1.35), P3(D(14.4), 1.45)], ember ? iron : thorn ? o.p : gold); if (!ember && !thorn) { k.gem(...D(13.4), 1.1, o.a); k.ball(...D(20.6, -1), 0.9, 0.9, o.a); }
}
function twinblades(k: Icon, o: Item): void {
  const one = (flip: boolean) => {
    const f = ([x, y]: Pt): Pt => (flip ? [24 - x, y] : [x, y]), P = (s: number, t = 0) => f(D(s, t)), fit = o.id === 'pendulum-pair' ? of('copper') : o.g > 1 ? gold : iron;
    if (o.id === 'pendulum-pair') { k.tube([P3(P(6), 0.75), P3(P(20), 0.75)], o.p); k.poly([P(18, -5.4), P(20.6, -2.6), P(20.6, 2.6), P(18, 5.4), P(22.4, 5), P(25.6, 1.8), P(25.6, -1.8), P(22.4, -5)], o.p, { round: 1.3 }); k.ball(...P(20.6), 1.5, 1.5, fit); }
    else if (o.id === 'shutterblades') k.poly([P(7.4, -1.7), P(23.4, -1.9), P(26.4, 1.7), P(7.4, 1.7)], o.p, { round: 1 }); else k.blade(P(7), P(26.8), (t) => { const w = 1.6 * (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3); return [w, w]; }, o.p, { fuller: 0.35 });
    if (o.id === 'shutterblades') for (const s of [11, 15, 19]) k.carve([P(s, -1.6), P(s + 1.6, 1.6)], -1.8);
    k.tube([P3(P(1.6), 0.95), P3(P(6.4), 0.95)], o.g > 1 ? o.s : hide); for (const s of [2.8, 4.4]) k.carve([P(s - 0.4, -0.9), P(s + 0.4, 0.9)], -1.4, 0);
    k.tube([P3(P(6.8, -2.7), 0.7), P3(P(6.8, 2.7), 0.7)], fit); k.ball(...P(1.2), 1.2, 1.2, fit); if (o.g > 1) k.gem(...P(6.8), 1.05, flip ? of('sapphire') : o.a);
  };
  one(true); one(false);
}

function tome(k: Icon, o: Item): void {
  const id = o.id, m = o.p, f = id === 'ossuary-ledger' ? hide : id === 'book-of-decrees' ? of('red', 'metal') : gold;
  // The book leans back: cover, spine to the left, its pages showing below and to the right.
  k.poly([[6.4, 20.6], [19.6, 19], [21.4, 20.4], [8, 22.6]], of('parchment'), { n: [0.1, 0.5], b: -0.3 }); k.poly([[19.4, 2.2], [21.2, 3.6], [21.4, 20.4], [19.6, 19.4]], of('parchment'), { n: [0.6, 0.1] });
  for (const d of [0.7, 1.3]) k.carve([[6.6 + d, 20.8 + d * 0.9], [19.8 + d, 19.2 + d * 0.9]], -1.4, 0);
  k.poly([[4.6, 3.8], [18.8, 1.6], [20, 2.8], [20, 18.6], [18.8, 19.8], [6, 21.6], [4.6, 20]], m, { round: 1.2, n: [-0.1, -0.15] }); k.tube([[4.4, 4.6, 1.5], [4.8, 20.4, 1.5]], m, { b: -0.4 });
  for (const y of [7.4, 12.2, 17]) k.tube([[3.4, y, 0.55], [6, y - 0.3, 0.55]], f);
  for (const [x, y, a, b] of [[7.4, 4.4, 1, 1], [18.6, 2.7, -1, 1], [7.6, 20, 1, -1], [18.6, 18.4, -1, -1]] as const) k.poly([[x, y], [x + a * 3, y - a * 0.4], [x, y + b * 3]], f, { round: 0.7 });
  if (id === 'order-codex') { k.ball(12.8, 11.4, 4.2, 4.4, of('basalt', 'metal')); k.flame(12.8, 13.4, 4.8, 6.4, 'fire', 2); k.ring(12.8, 11.4, 4.3, 4.5, 0.9, gold); }
  else if (id === 'book-of-decrees') { for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; k.tube([[12.8, 11.2, 0.5], [12.8 + Math.cos(a) * (i % 2 ? 4 : 5.4), 11.2 + Math.sin(a) * (i % 2 ? 4 : 5.4), 0.42]], f); } k.ball(12.8, 11.2, 2.5, 2.5, m); k.gem(12.8, 11.2, 1.7, o.a); }
  else if (id === 'ossuary-ledger') { k.ball(12.8, 10, 3.6, 3.5, m, { b: 0.6 }); k.rect(11.2, 12.4, 3.2, 2.4, m, { round: 0.8, b: 0.4 }); for (const s of [-1, 1]) k.ball(12.8 + s * 1.5, 10.2, 1, 1.1, dark, { b: -5 }); k.carve([[12.8, 12.4], [12.8, 14.6]], -3, 0); k.tube([[17.4, 9.6, 0.9], [20.6, 9.4, 0.9]], hide); }
  else { k.poly([[9, 16], [9, 9], [12.8, 5.6], [16.6, 8.4], [16.6, 15]], gold, { round: 1 }); k.poly([[10.4, 15], [10.4, 9.6], [12.8, 7.4], [15.2, 9.2], [15.2, 14.2]], dark, { b: -4 }); k.gem(12.8, 11.8, 1.8, o.a); }
  if (id !== 'ossuary-ledger') { k.poly([[15.4, 19.4], [17, 19.2], [17, 23], [16.2, 22], [15.4, 23]], of(id === 'litany-of-the-gate' ? 'violet' : 'red', 'cloth'), { b: 0.4 }); k.rect(18.4, 9.6, 2.8, 2.2, f, { round: 0.8 }); }
}

function orb(k: Icon, o: Item): void {
  const R = 7.4, cx = 12, cy = 9.6;
  const claws = (m: M) => { k.lathe(12, [[17, 2.4], [18.4, 1.6], [20, 2.4], [22.6, 6]], m); for (const [x0, x1] of [[-3.4, -7], [3.4, 7]] as const) k.tube([[12 + x0 * 0.4, 18.4, 1.1], [12 + x1 * 0.9, 16, 1], [12 + x1 * 1.12, 11.6, 0.8], [12 + x1 * 0.94, 7.8, 0.45]], m, { smooth: true }); k.tube([[12, 18.4, 1.1], [12, 16.2, 0.7]], m); };
  switch (o.id) {
    case 'eye-of-the-radiant': // It looks back.
      for (let i = 0; i < 10; i++) { const a = Math.PI + (i * Math.PI) / 9; k.blade([cx + Math.cos(a) * 6, cy + Math.sin(a) * 6], [cx + Math.cos(a) * 9, cy + Math.sin(a) * 8.8], taper(1), gold); }
      k.ball(cx, cy, 7, 7, { r: 'crimson', kind: 'soul' }, { b: -0.4 }); k.poly([[5.8, 9.6], [9, 6.4], [12, 5.6], [15, 6.4], [18.2, 9.6], [15, 12.6], [12, 13.4], [9, 12.6]], of('topaz', 'soul'), { b: 0.6 }); k.ball(cx, cy, 3, 3.2, of('fire', 'soul'), { b: 0.5 }); k.poly([[12, 5.8], [13, 9.6], [12, 13.2], [11, 9.6]], dark, { b: -5 }); k.glint(9.4, 7); claws(gold); return;
    case 'the-last-ember':
      k.ball(cx, cy, R, R, of('basalt')); k.flame(cx, cy + 5, 9.6, 11, 'fire', 3); k.ring(cx, cy, R - 0.2, R - 0.2, 1, of('glass'), { a0: 2.6, a1: 4.6, b: 0.4 }); k.glint(8, 5.4); claws(of('basalt', 'metal')); k.gem(12, 19.6, 1.1, of('ruby')); return;
    case 'awakening-moonstone': // The moon, with its seas.
      k.ball(cx, cy, R, R, of('glass', 'stone'), { b: 1.4 }); for (const [x, y, r] of [[9.4, 7, 1.7], [14.6, 10.6, 2.2], [10, 12.6, 1.3], [14, 5, 1]] as const) k.ball(x, y, r, r * 0.85, of('glass', 'stone'), { b: -0.6 }); k.ball(cx + 3.4, cy + 1.4, R, R, of('glass', 'stone'), { b: -1.4, keep: (x, y) => Math.hypot(x - cx, y - cy) < R && Math.hypot(x - cx + 1.8, y - cy + 1) > R }); claws(o.s); return;
    default: // Something small and pale sleeps in it.
      k.ball(cx, cy, R, R, of('soul', 'glass'), { b: 0.6 }); k.ball(cx, cy + 0.6, 3.6, 4, of('white', 'soul'), { b: 0.8 }); k.tube([[10.4, 11.6, 0.9], [9, 13.6, 0.7], [11, 14.8, 0.42]], of('white', 'soul'), { smooth: true }); for (const s of [-1, 1]) k.dot(cx + s * 1.4 - 0.5, cy, dark, 1); k.glint(8.4, 5.4); k.glint(9.2, 4.8); claws(silver); k.gem(12, 19.6, 1, of('diamond'));
  }
}
export const TEMPLATES: Record<string, Template> = {
  dagger: { s: 'leather', a: 'ruby', paint: dagger }, greatsword: { s: 'leather', a: 'sapphire', paint: greatsword }, rapier: { s: 'leather', a: 'emerald', paint: rapier },
  scythe: { s: 'timber', a: 'soul', paint: scythe }, sickle: { s: 'leather', a: 'emerald', paint: sickle }, staff: { s: 'timber', a: 'sapphire', paint: staff },
  wand: { s: 'leather', a: 'soul', paint: wand }, crossbow: { s: 'timber', a: 'white', paint: crossbow }, flail: { s: 'leather', a: 'ruby', paint: flail },
  mace: { s: 'leather', a: 'topaz', paint: mace }, halberd: { s: 'timber', a: 'ruby', paint: halberd }, glaive: { s: 'timber', a: 'emerald', paint: glaive },
  twinblades: { s: 'leather', a: 'ruby', paint: twinblades }, tome: { s: 'parchment', a: 'ruby', paint: tome }, orb: { s: 'gilded', a: 'soul', paint: orb },
};
