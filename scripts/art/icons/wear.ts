/** What is worn, carried and lit (T-065, redrawn in T-175). */
import { of, type Item, type Template } from './core.ts';
import { jewel, trim } from './gear.ts';
import { VOID } from './iso.ts';
import type { Icon, M, Pt, Pt3 } from './sculpt.ts';

const dark: M = VOID;
/** Mirrors a run of points about x = 12 and joins the two halves into one outline. */
const both = (pts: readonly Pt[]): Pt[] => [...pts, ...[...pts].reverse().map(([x, y]): Pt => [24 - x, y])];

function horns(k: Icon, m: M, out: number, up: number): void {
  for (const s of [-1, 1]) k.tube([[12 + s * 6, 9.4, 1.6], [12 + s * out, 8.2, 1.35], [12 + s * (out + 0.8), up + 2, 0.8], [12 + s * (out - 0.6), up, 0.42]] as Pt3[], m, { smooth: true });
}
function plume(k: Icon, m: M): void {
  k.tube([[12, 4.4, 1], [14.6, 2.4, 1.6], [18.4, 3.4, 1.9], [20.6, 7.4, 1.6], [21, 11.4, 0.6]], m, { smooth: true });
  k.carve([[14, 3], [18, 4], [20, 8]], -1);
}
/** The slit a face looks out of. */
const slit = (k: Icon, y: number, w: number, h = 1.5) => k.rect(12 - w, y, w * 2, h, dark, { b: -4 });

function helm(k: Icon, o: Item): void {
  const m = o.p, f = trim(o), dome = (rx: number, ry: number, y: number) => k.ball(12, y, rx, ry, m, { keep: (_x, Y) => Y <= y + 0.5 });
  const cheeks = (y0: number, y1: number, w: number, gap: number) => k.one(() => {
    for (const s of [-1, 1]) k.poly([[12 + s * w, y0], [12 + s * gap, y0], [12 + s * gap, y1 - 2], [12 + s * (gap + 1.6), y1], [12 + s * (w - 0.6), y1 - 1.4]], m, { round: 1.8, n: [s * 0.3, 0] });
  });
  const face = (y0: number, y1: number, w: number) => k.poly(both([[12 - w, y0], [12 - w + 0.4, y1 - 2], [12 - w + 2, y1]]), of('leather'), { b: -2 });
  /** A whole mask, open only at the eyes and down the mouth. */
  const mask = (y0: number, y1: number, w: number) => {
    k.poly(both([[12 - w, y0], [12 - w + 0.6, y1 - 4.6], [12 - 3.4, y1 - 0.8], [11.4, y1]]), m, { round: 2.6, n: [-0.1, 0.05] });
    for (const s of [-1, 1]) k.poly([[12 + s * 1.2, y0 + 2.6], [12 + s * 4.6, y0 + 1.6], [12 + s * 5.2, y0 + 3.4], [12 + s * 1.6, y0 + 4.4]], dark, { b: -5 });
    k.poly([[11.2, y0 + 5.6], [12.8, y0 + 5.6], [12.6, y1 - 0.6], [11.4, y1 - 0.6]], dark, { b: -5 });
  };
  switch (m.r) {
    case 'stone': // A pot of chipped stone with a nose guard.
      face(11, 20.6, 6); dome(8, 9, 12.4); cheeks(12, 20.6, 7.8, 4.4);
      k.rect(3.6, 11.4, 16.8, 2.8, m, { round: 1.2, b: 0.4 }); k.poly([[10.6, 12.4], [13.4, 12.4], [13, 18.4], [11, 18.4]], m, { round: 1, b: 0.5 });
      return;
    case 'bone': // The brow of some large beast's skull.
      k.ball(12, 10.6, 8.2, 8, m); k.poly(both([[4.6, 11], [5.4, 17], [8, 21]]), m, { round: 2.4 });
      for (const s of [-1, 1]) { k.ball(12 + s * 3.7, 12.8, 2.1, 2.2, dark, { b: -5, rot: s * 0.4 }); k.tube([[12 + s * 7, 7.4, 1.3], [12 + s * 9.6, 4.6, 0.9], [12 + s * 9.4, 1.8, 0.42]], m, { smooth: true }); }
      k.poly([[12, 14.4], [13.4, 17], [10.6, 17]], dark, { b: -5 });
      for (const x of [8.6, 10.3, 12, 13.7, 15.4]) k.carve([[x, 18.8], [x, 21]], -2.4, 0);
      return;
    case 'copper': // A cone beaten from one sheet, with a rim and a mail curtain.
      k.poly(both([[5, 13], [4.6, 21], [7, 22]]), of('iron'), { b: -1 });
      for (const y of [15, 17, 19, 21]) for (let x = 5; x < 20; x += 2) k.dot(x + (y % 4 === 1 ? 1 : 0), y, of('iron'), 4, true);
      face(12.4, 19.4, 4.2); k.lathe(12, [[1.4, 0.4], [4, 2.6], [8, 5.6], [13, 7.8]], m); k.carve([[12, 3], [12, 12]], 1.4);
      k.rect(3.6, 11.8, 16.8, 2.2, f, { round: 0.9 }); k.poly([[11, 13], [13, 13], [12.7, 17.6], [11.3, 17.6]], f, { round: 0.8 });
      return;
    case 'iron': // A great helm: flat-topped, a cross for the eyes.
      k.lathe(12, [[3.2, 6], [5, 7.2], [13, 7.6], [20, 7], [22.4, 5.4]], m); k.ball(12, 4.2, 6.2, 2, m, { b: 0.4 });
      slit(k, 10.4, 6.2); k.rect(11.2, 4.6, 1.6, 17.4, f, { round: 0.7 }); k.rect(4.8, 9, 14.4, 1.4, f, { round: 0.6 });
      for (const s of [-1, 1]) for (const y of [14.6, 16.6, 18.6]) { k.dot(12 + s * 3 - 0.5, y, dark, 0, k.big); k.dot(12 + s * 4.8 - 0.5, y, dark, 0, k.big); }
      return;
    case 'silver': // A knight's sallet with a pointed visor and a red plume.
      plume(k, of('red')); dome(7.8, 8.4, 11.8); k.poly(both([[4.2, 11], [4.6, 16], [7.4, 20.4], [10.6, 22.4]]), m, { round: 2.6, n: [-0.1, 0.1] });
      slit(k, 11.6, 6.4, 1.6); k.carve([[12, 13.6], [12, 22]], 1.6);
      for (const s of [-1, 1]) for (const i of [0, 1, 2]) k.carve([[12 + s * (2 + i * 1.6), 15.6], [12 + s * (2 + i * 1.4), 18.4 - i * 0.4]], -2.6, 0);
      k.tube([[4, 11, 0.75], [12, 9.8, 0.75], [20, 11, 0.75]], f, { smooth: true });
      return;
    case 'ember': // Forged round a coal: it burns behind the visor.
      dome(7.6, 8.8, 12); k.poly(both([[4.4, 11.4], [5, 17.6], [8.6, 22]]), m, { round: 2.4 });
      k.poly([[5.6, 11], [11.2, 13], [11.2, 15.2], [6.6, 13.8]], of('fire')); k.poly([[18.4, 11], [12.8, 13], [12.8, 15.2], [17.4, 13.8]], of('fire'));
      k.poly([[10.6, 1.4], [13.4, 1.4], [13, 12], [11, 12]], f, { round: 1 }); horns(k, of('basalt', 'metal'), 8.6, 1.8);
      return;
    case 'gilded': { // The sun behind the head, as the kings of Aurelheim wore it.
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1.08 + i * 0.105), R = i % 2 ? 8.4 : 10.6; k.blade([12 + Math.cos(a) * 4, 11.4 + Math.sin(a) * 4], [12 + Math.cos(a) * R, 11.4 + Math.sin(a) * R], (t) => [1.3 * (1 - t * 0.8), 1.3 * (1 - t * 0.8)], m); }
      dome(6.9, 7, 12.4); mask(11.6, 22.4, 6.9);
      k.tube([[5, 12.2, 0.9], [12, 10.8, 1.1], [19, 12.2, 0.9]], f, { smooth: true }); k.poly([[11.2, 11.6], [12.8, 11.6], [12.5, 16], [11.5, 16]], f, { round: 0.8 }); k.gem(12, 10.6, 1.3, of('ruby'));
      return;
    }
    case 'crimson': // Cut like a stone, with a crest of splinters.
      for (const [x, h] of [[-4.4, 5.4], [-2.4, 3.2], [0, 1.2], [2.4, 3.2], [4.4, 5.4]] as const) k.blade([12 + x * 0.8, 10], [12 + x * 1.5, h], (t) => [1.4 * (1 - t), 1.4 * (1 - t)], m);
      dome(7.4, 6.6, 12); k.poly(both([[4.6, 11.4], [4.8, 17], [9, 22]]), m, { round: 2 });
      slit(k, 12.8, 5.4); k.tube([[4.6, 12, 0.8], [12, 10.8, 1], [19.4, 12, 0.8]], f, { smooth: true }); k.gem(12, 10.7, 1.4, jewel(o));
      return;
    case 'basalt': // A keep's tower for a head.
      k.lathe(12, [[5, 7], [9, 7.4], [18, 7.8], [22.4, 6.8]], m);
      for (const x of [4.4, 9.6, 14.8]) k.rect(x, 2.4, 4.8, 5, m, { round: 1, b: 0.3 });
      slit(k, 11, 5.6, 1.8); k.rect(3.8, 8.4, 16.4, 1.8, f, { round: 0.8 }); k.rect(3.8, 18.8, 16.4, 1.8, f, { round: 0.8 });
      for (const y of [14.6, 16.4]) for (const x of [9, 11.5, 14]) k.dot(x, y, dark, 0, k.big);
      k.gem(12, 9.2, 1.4, jewel(o));
      return;
    case 'obsidian': // No face: two eyes, and horns that sweep back.
      horns(k, m, 9, 1.4); dome(7.2, 8, 11.6); k.poly(both([[4.8, 11], [5.6, 17], [12, 22.8]]), m, { round: 2.4 });
      for (const s of [-1, 1]) k.poly([[12 + s * 1.4, 14.2], [12 + s * 5.4, 11.6], [12 + s * 5, 13.8], [12 + s * 2, 15.4]], of('amethyst', 'soul'), { b: 2.4 });
      k.poly([[10.8, 3], [13.2, 3], [12.8, 12.4], [12, 14], [11.2, 12.4]], f, { round: 0.9 });
      return;
    case 'gatesteel': // The crown of the order that held the gate.
      dome(7.2, 7.6, 12.6); mask(11.8, 22.8, 7.2);
      for (const [x, h] of [[-6.4, 4], [-3.4, 3], [0, 1.2], [3.4, 3], [6.4, 4]] as const) k.poly([[12 + x - 1.4, 10], [12 + x, h], [12 + x + 1.4, 10]], f, { round: 0.9 });
      k.tube([[4.6, 10.6, 1.1], [12, 9.6, 1.3], [19.4, 10.6, 1.1]], f, { smooth: true }); k.gem(12, 9.6, 1.4, jewel(o));
      for (const s of [-1, 1]) k.dot(12 + s * 3.4 - 0.5, 14, of('glass', 'ice'), 6);
      return;
    default: dome(8, 8, 12); k.poly(both([[4, 11.6], [5, 21]]), m, { round: 2 });
  }
}

function cuirass(k: Icon, o: Item): void {
  const m = o.p, f = trim(o), r = m.r;
  // Straps and the dark of the neck first, then the plate over them.
  k.poly(both([[7.4, 2.6], [8.4, 6.6]]), dark, { b: -3 });
  for (const s of [-1, 1]) k.tube([[12 + s * 5.4, 2.6, 1.3], [12 + s * 4.6, 7, 1.2]], of('leather'));
  k.poly(both([[4, 5.4], [7.4, 3.8], [9, 6.4], [11.9, 7.4]]).concat([[20.2, 10.6], [18.6, 13], [18.8, 19.4], [12, 21.4], [5.2, 19.4], [5.4, 13], [3.8, 10.6]]), m, { round: 3.4, n: [-0.12, -0.05] });
  if (r === 'bone') { for (const y of [9.6, 12.2, 14.8, 17.4]) { k.tube([[5.8, y + 1.4, 0.75], [9, y - 0.2, 0.95], [11.4, y + 0.3, 0.8]], m, { smooth: true, b: 0.8 }); k.tube([[18.2, y + 1.4, 0.75], [15, y - 0.2, 0.95], [12.6, y + 0.3, 0.8]], m, { smooth: true, b: 0.4 }); } k.tube([[12, 7.6, 1.1], [12, 20.4, 1.1]], m, { b: 0.6 }); }
  else if (r === 'stone' || r === 'basalt') { k.carve([[5, 12.6], [19, 12.6]], -1.8); k.carve([[12, 7.6], [12, 12.4]], -1.6); k.carve([[8.6, 12.8], [8.6, 20]], -1.4); k.carve([[15.4, 12.8], [15.4, 20]], -1.4); }
  else {
    k.carve([[12, 7.8], [12, 20.6]], 1.6, 0);
    k.carve([[6.6, 12.8], [9.6, 14], [11.4, 13]], -1.6); k.carve([[17.4, 12.8], [14.4, 14], [12.6, 13]], -1.6);
    k.carve([[6.6, 17], [12, 18.6], [17.4, 17]], -1.3);
  }
  if (o.g) {
    k.tube([[7.6, 4.8, 0.6], [9.4, 7, 0.6], [12, 8, 0.7], [14.6, 7, 0.6], [16.4, 4.8, 0.6]], f, { smooth: true });
    k.tube([[5.2, 19.4, 0.8], [12, 21.4, 0.8], [18.8, 19.4, 0.8]], f, { smooth: true });
  } else k.tube([[5.2, 18.8, 1], [12, 20.6, 1], [18.8, 18.8, 1]], of('leather'), { smooth: true });
  // Shoulders: small caps for plain sets, tiered ones for the great.
  const cap = (s: number) => {
    k.ball(12 + s * 8, 7.4, 3, 3.1, m, { rot: s * 0.4, b: 0.3 });
    if (o.g > 1) { k.tube([[12 + s * 10.4, 5.8, 0.7], [12 + s * 9.6, 10, 0.7]], f); if (r === 'obsidian' || r === 'crimson') k.blade([12 + s * 8.4, 5.6], [12 + s * 10.2, 1], (t) => [1.2 * (1 - t), 1.2 * (1 - t)], m); else k.ball(12 + s * 8.4, 4, 1.4, 1.4, f); }
  };
  cap(1); cap(-1);
  if (r === 'gilded') { for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; k.tube([[12, 12.4, 0.5], [12 + Math.cos(a) * 3.6, 12.4 + Math.sin(a) * 3.6, 0.42]], f); } k.gem(12, 12.4, 1.4, of('ruby')); }
  if (o.g > 1) { k.poly([[12, 8.6], [15, 12], [12, 15.6], [9, 12]], f, { round: 1 }); k.gem(12, 12, 1.6, jewel(o)); }
}

function greaves(k: Icon, o: Item): void {
  const m = o.p, f = trim(o), leg = (x: number, b: number) => {
    k.poly([[x - 2.9, 2.2], [x + 2.7, 2.2], [x + 2.4, 9], [x - 2.4, 9]], of('leather'), { round: 1.6, b: b - 0.4 });
    k.poly([[x - 2.8, 3.4], [x + 2.6, 3.4], [x + 2.2, 8], [x - 2.4, 8]], m, { round: 1.7, b });
    k.lathe(x, [[10, 2.6], [13, 2.9], [18.4, 2.1], [20, 2.4]], m, { b });
    k.poly([[x - 2.6, 19.2], [x + 2.4, 19.2], [x + 2.4, 22.6], [x - 4.6, 22.6], [x - 4.2, 21]], m, { round: 1.4, b });
    k.ball(x - 0.1, 9.6, 2.9, 2.5, m, { b: b + 0.4 });
    if (m.r === 'bone') for (const y of [13, 15.4, 17.8]) k.carve([[x - 2.6, y], [x + 2.6, y]], -1.6);
    else if (m.r === 'stone' || m.r === 'basalt') { k.carve([[x - 2.6, 14.4], [x + 2.6, 14.4]], -1.6); k.carve([[x, 14.6], [x, 19]], -1.4); }
    else if (m.kind === 'metal') k.carve([[x - 0.4, 12.6], [x - 0.4, 18.4]], 1.4, 0);
    if (o.g) { k.tube([[x - 2.5, 19, 0.7], [x + 2.3, 19, 0.7]], f); k.tube([[x - 2.8, 3.2, 0.7], [x + 2.6, 3.2, 0.7]], f); }
    if (o.g > 1) { k.poly([[x - 1.8, 9.6], [x, 6.4], [x + 1.6, 9.6], [x, 12]], f, { round: 0.8 }); k.gem(x - 0.1, 9.4, 1, jewel(o)); if (m.r === 'obsidian' || m.r === 'crimson') k.blade([x + 1.6, 10], [x + 4, 7], (t) => [1 - t, 1 - t], m); }
    else if (o.g) k.ball(x - 0.1, 9.4, 1.1, 1.1, f);
  };
  leg(17.4, -0.5); leg(7.4, 0);
}

function shield(k: Icon, o: Item): void {
  const m = o.p, f = trim(o), r = m.r, kite: Pt[] = both([[4, 3.8], [3.8, 11], [6, 17], [12, 22.8]]);
  const heater = (inset: number): Pt[] => kite.map(([x, y]) => [12 + (x - 12) * (1 - inset / 8), 12 + (y - 12) * (1 - inset / 10)]);
  if (r === 'timber' || r === 'stone' || r === 'copper') {
    // A round shield: planks, one slab, or a beaten disc.
    k.ball(12, 12, 10.4, 10.4, r === 'timber' ? of('iron') : r === 'copper' ? m : of('timber'));
    if (r === 'timber') { k.ball(12, 12, 8.7, 8.7, m, { flat: 0.45 }); for (const x of [6.6, 9.4, 14.6, 17.4]) k.carve([[x, 4], [x, 20]], -1.8); }
    if (r === 'stone') { k.ball(12, 12, 8.8, 8.8, m, { flat: 0.6 }); k.carve([[6, 7], [10, 10.4], [8.6, 14], [11, 18.6]], -1.6); k.carve([[17.4, 6.6], [14.6, 10]], -1.4); }
    if (r === 'copper') { k.ring(12, 12, 7.6, 7.6, 0.9, m, { b: 1 }); k.ring(12, 12, 5, 5, 0.9, m, { b: -1 }); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; k.dot(12 + Math.cos(a) * 9 - 0.5, 12 + Math.sin(a) * 9 - 0.5, of('iron'), 5); } }
    k.ball(12, 12, 3, 3, r === 'copper' ? of('iron') : r === 'stone' ? m : of('iron')); k.glint(11, 10.8);
    return;
  }
  if (r === 'bone') { // Ribs lashed over a hide.
    k.poly(kite, of('leather'), { round: 2 });
    for (const y of [6, 9.4, 12.8, 16]) { const w = y > 14 ? 5.4 : 7.6; k.tube([[12 - w, y + 1.6, 1], [12, y - 1, 1.3], [12 + w, y + 1.6, 1]], m, { smooth: true }); }
    k.ball(12, 7, 3.6, 3.4, m, { b: 0.4 }); for (const s of [-1, 1]) k.ball(12 + s * 1.5, 7.4, 0.95, 1, dark, { b: -5 }); k.rect(11, 9.4, 2, 1.4, m); k.tube([[12, 11.4, 0.9], [12, 21, 0.7]], m);
    return;
  }
  k.poly(kite, o.g ? f : m, { round: 1.8 });
  k.poly(heater(1.5), m, { round: 2.6, n: [-0.12, -0.06] });
  if (m.kind === 'metal') { k.poly(heater(1.5), m, { round: 1.2, n: [0.5, 0.2], keep: (x) => x > 12 }); k.poly(heater(1.5), m, { round: 1.2, n: [-0.42, -0.2], keep: (x) => x <= 12 }); }
  if (r === 'iron') { k.rect(10.9, 4.6, 2.2, 16.4, f, { round: 0.9 }); k.rect(5.2, 9.2, 13.6, 2.2, f, { round: 0.9 }); }
  if (r === 'silver') { // The moon over the cloister.
    k.ball(12, 11, 4.2, 4.2, f); k.ball(13.8, 10, 3.6, 3.6, m, { b: -0.8 });
  }
  if (r === 'ember') k.flame(12, 14.4, 6, 10, 'fire', 2);
  if (r === 'gilded') { for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, R = i % 2 ? 4.4 : 6.2; k.tube([[12, 11, 0.6], [12 + Math.cos(a) * R, 11 + Math.sin(a) * R, 0.42]], f); } k.ball(12, 11, 2.6, 2.6, f); k.gem(12, 11, 1.4, of('ruby')); }
  if (r === 'crimson') { for (const s of [-1, 1]) k.blade([12 + s * 1, 12], [12 + s * 7.4, 5.4], (t) => [1.4 * (1 - t), 1.4 * (1 - t)], f); k.blade([12, 11], [12, 20.6], (t) => [1.5 * (1 - t), 1.5 * (1 - t)], f); }
  if (r === 'basalt') { k.rect(5.6, 6.6, 12.8, 1.8, f, { round: 0.8 }); k.rect(6.4, 14.4, 11.2, 1.8, f, { round: 0.8 }); for (const x of [7, 16]) for (const y of [7, 14.8]) k.dot(x, y, f, 6); }
  if (r === 'obsidian') for (const s of [-1, 1]) k.tube([[12 + s * 1.6, 17.4, 0.5], [12 + s * 5.4, 13, 0.9], [12 + s * 5, 8, 0.8], [12 + s * 2.4, 5.8, 0.45]], f, { smooth: true });
  if (r === 'gatesteel') { // The gate itself, shut.
    k.poly([[7.6, 17], [7.6, 9], [9, 6.6], [12, 5.4], [15, 6.6], [16.4, 9], [16.4, 17]], f, { round: 0.9 }); k.poly([[9, 16.4], [9, 9.4], [12, 7], [15, 9.4], [15, 16.4]], dark, { b: -2 });
    for (const x of [10, 12, 14]) k.tube([[x, 8, 0.45], [x, 16.4, 0.45]], m, { b: 1 });
  }
  if (o.g > 1) k.gem(12, 11.4, r === 'gatesteel' ? 1.5 : 2, jewel(o));
}

const wax = of('white', 'wax');
function lit(k: Icon, x: number, y: number, h: number, w = 1.15): void {
  k.lathe(x, [[y, w], [y + h, w]], wax); k.dot(x - 0.5, y - 0.6, of('basalt'), 1, k.big); k.flame(x, y - 1.2, 2.2, 3.6, 'fire', x);
}

export const TEMPLATES: Record<string, Template> = {
  helm: { s: 'leather', paint: helm },
  cuirass: { s: 'leather', paint: cuirass },
  greaves: { s: 'leather', paint: greaves },
  shield: { s: 'timber', paint: shield },
  torch: { a: 'fire', paint(k, o) {
    const f = trim(o);
    k.tube([[7, 22.4, 1], [12.4, 11.6, 1.35]], o.p);
    if (o.p.r === 'bone') k.ball(6.8, 21.8, 1.8, 1.8, o.p);
    if (o.g) k.ball(6.9, 22, 1.4, 1.4, f);
    k.tube([[8.6, 19.2, 1.4], [10, 16.4, 1.5]], of('leather'), { b: -0.3 });
    k.flame(14, 9.6, 9.4, 9.2, 'fire', o.tier);
    if (o.g) { for (const s of [-1, 0, 1]) k.tube([[12.8, 12, 0.8], [13.8 + s * 3, 9.2 + Math.abs(s) * -0.2, 0.6], [14.4 + s * 3.4, 6.8, 0.42]], f, { smooth: true }); k.tube([[11, 11.2, 1], [15, 13, 1]], f); }
    else { k.tube([[12, 12.6, 1.9], [13.4, 9.6, 2.1]], of('parchment', 'cloth'), { b: -1.4 }); k.carve([[10.6, 11.4], [14.6, 12.6]], -1.6, 0); }
    if (o.g > 1) k.gem(12.9, 12.4, 1.1, jewel(o));
  } },
  lantern: { s: 'glass', a: 'fire', paint(k, o) {
    const m = o.p, f = o.g ? trim(o) : m;
    k.ring(12, 3.8, 3.2, 2.4, 1.1, of(o.g ? 'gilded' : 'iron'), { a0: Math.PI, a1: Math.PI * 2 });
    k.rect(7, 9, 10, 9.6, dark, { b: -2.6 });
    k.ball(12, 14, 4.6, 5, of('fire', 'soul'), { b: 0.4 }); k.flame(12, 16.4, 5, 7, 'fire', o.tier); 
    k.carve([[8.4, 10], [8.4, 14]], 2.4, 0);
    for (const x of [6, 12, 18]) if (x !== 12 || o.g === 0) k.tube([[x, 8, x === 12 ? 0.42 : 0.95], [x, 19.4, x === 12 ? 0.42 : 0.95]], m);
    k.poly([[4.4, 9], [8.6, 4.4], [15.4, 4.4], [19.6, 9]], m, { round: 1.6, n: [-0.2, -0.4] });
    k.rect(4.2, 8.2, 15.6, 1.5, f, { round: 0.7 }); k.rect(4.8, 18.4, 14.4, 1.7, f, { round: 0.7 }); k.rect(6.4, 20, 11.2, 2, m, { round: 0.9 });
    if (o.g > 1) { k.gem(12, 6.4, 1.2, jewel(o)); for (const x of [4.8, 19.2]) k.ball(x, 7.6, 1.2, 1.2, f); }
  } },
  candle: { s: 'white', a: 'fire', paint(k, o) {
    const m = o.p, f = o.g ? trim(o) : m;
    if (o.g < 2) {
      lit(k, 12, 8.6, 7.4, 1.7); k.poly([[10.4, 11], [10.4, 8.6], [11.4, 8.6], [11.4, 13]], wax, { b: 0.6 });
      k.lathe(12, [[14.4, 3.4], [15.6, 3.6], [16.4, 1.3], [18.6, 1.2], [20, 3.4], [22, 6]], m);
      if (o.g) { k.lathe(12, [[14.2, 3.8], [15.4, 3.8]], f); k.lathe(12, [[17, 1.9], [18.2, 1.9]], f); }
      else k.ring(18.2, 18.8, 2, 2, 1, m);
      return;
    }
    lit(k, 5.2, 9.6, 4.6); lit(k, 18.8, 9.6, 4.6); lit(k, 12, 6.4, 6);
    k.tube([[5.2, 14.6, 0.9], [6.4, 17.6, 0.9], [12, 17.8, 1.1], [17.6, 17.6, 0.9], [18.8, 14.6, 0.9]], m, { smooth: true });
    for (const [x, y] of [[5.2, 14.4], [18.8, 14.4], [12, 12.6]] as const) k.lathe(x, [[y - 0.6, 2.3], [y + 0.6, 1.7]], f);
    k.lathe(12, [[13, 1.1], [18, 1.1], [20.2, 2.4], [22.4, 5.4]], m); k.gem(12, 17.4, 1.3, jewel(o));
  } },
  chandelier: { s: 'white', a: 'fire', paint(k, o) {
    const m = o.p, f = o.g ? trim(o) : of('iron');
    for (const x of [4, 20]) k.tube([[12, 4.6, 0.42], [x, 14.4, 0.42]], of('iron'), { b: 0.4 });
    k.tube([[12, 1.2, 0.6], [12, 12, 0.6]], of('iron')); k.ring(12, 3, 1.5, 1.6, 0.9, f);
    lit(k, 8.2, 9.6, 3); lit(k, 15.8, 9.6, 3);
    k.ring(12, 14.6, 8.6, 2.9, 1.9, m, { a0: Math.PI, a1: Math.PI * 2, b: -1 });
    lit(k, 3.6, 10.8, 3.6); lit(k, 20.4, 10.8, 3.6); lit(k, 12, 13, 3.8);
    k.ring(12, 14.9, 8.8, 3.2, 2.2, m, { a0: 0, a1: Math.PI });
    for (const [x, y] of [[3.8, 15], [12, 18], [20.2, 15]] as const) k.ball(x, y, 1.3, 1.1, f);
    if (o.g) { k.lathe(12, [[18.6, 1.5], [20.4, 1], [22.6, 0.4]], f); } if (o.g > 1) { k.gem(12, 19.4, 1.4, jewel(o)); for (const x of [6.8, 17.2]) k.gem(x, 19.4, 0.95, jewel(o)); }
  } },
};
