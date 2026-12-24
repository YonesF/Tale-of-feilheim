/**
 * What the Hearthwild stands on and is built of (T-176). The natural grounds are laid by the same hand as the rest of
 * the realms (`scenery/mass.ts`); the twelve materials get a pattern of their own each, on a grid of whole tiles, so that
 * a wall set tile by tile reads as one piece of work. Three sheets come out of it: grounds, blocks, and the walls behind.
 */
import { Pixmap, hex, mix, rng, withAlpha, type Color } from '../../lib/pixmap.ts';
import { ashlar, Carving, limb, ramp, type Ramp } from '../scenery/carve.ts';
import { longBone, skull } from '../scenery/ornament.ts';
import { BONE, EMBERGLASS, GOLD, IRON, MOSS, STONE } from '../scenery/ramps.ts';
import { LEAVES } from '../scenery/grove.ts';
import { broken, CELL, crag, crystals, earth, flags, grass, litter, masonry, over, paintMass, snow, SOIL, type Body, type Mass, type Top } from '../scenery/mass.ts';

const B = CELL.body;
/** Colours of the lands: each a step apart from the next in hue and in light, so a border can be seen. */
export const LAND = {
  mead: ramp('100b0c 1d1514 30241e 47352a 614a38 7d6249 9c7f60 bfa27f'),
  rust: ramp('0f090a 1e1212 331d19 4c2b22 683d2d 86543c a7724f c99a6e'),
  petal: ramp('0f0a10 1f141d 34222f 4c3444 684a5c 856478 a68598 c9abb9'),
  mire: ramp('070b0b 0f1716 1a2523 283733 394b44 4d6156 667b6b 879a85'),
  ribs: ramp('14100e 251f1a 3b322a 554a3d 716353 90806b b1a088 d3c4aa'),
  glass: ramp('0c1218 18242d 283a46 3c5562 547381 7293a0 97b4bd c1d6da'),
  frost: ramp('0a0f18 141d2b 223046 344764 4b6384 6783a3 8ea8c2 bdd0df'),
  cinder: ramp('09070a 140e11 221719 332224 4a3031 653f3d 855450 a8716a'),
  root: ramp('0c0807 1a110e 2b1d17 412d22 5a4030 755641 947256 b69474'),
  cistern: ramp('070b0f 10181e 1c2830 2b3b45 3e525d 556c76 728a92 98adb1'),
  lantern: ramp('09091a 131329 20203e 313156 454671 5e6090 8083af acafcf'),
  kiln: ramp('0b0606 190d0b 2b1611 422119 5d3022 7b4430 9d6147 c28a6a'),
  quarter: ramp('0b0a0b 171516 262324 393536 504a49 6a6360 89817b aca39a'),
  quiet: ramp('050409 0b0913 14111f 201c2f 2f2a43 423c5a 5c5578 807a9b'),
  sand: ramp('2a1c14 453020 664a30 8a6845 ab8759 c9a873 e2c793 f5e4bb'),
};
export const GREEN = ramp('0f2119 18351f 27502a 3b6e33 579043 7fb055 add277 e0efae');
export const FROSTGRASS = ramp('10222e 1c3b47 305862 4c7a80 73a09e 9fc4ba cbe2d2 f2faee');
export const BLUE = ramp('1c2c60 30478e 4d6bbc 7b98de b0c6f3 dfeaff ffffff fff3b8');
export const GOLDEN = ramp('5a3510 8a5a18 bd8626 e4b13c f7d56a fff0a8 fffbdc ffffff');
export const RUSTY = ramp('1f0b0c 3c1513 65231a 943a20 c15a2a e2853c f3b762 fde4a6');
export const PINK = ramp('4a1c36 7a3154 ab4f73 d17a93 eba8b4 f9d0d0 feebe4 ffffff');
export const FEN = ramp('0a1512 13271f 21402f 345c40 4e7a50 739a63 a2bb80 d3dbae');
export const PALE = ramp('1b1613 332a22 544636 7b6a4f a3906c c7b68e e2d6b4 f8f1da');
export const GLOW = ramp('06202a 0c3a45 13606a 1f8e92 45bdb2 86e0c8 c6f6dd ffffff');
export const DEEPGLOW = ramp('14103a 271f66 44369a 6b55c8 9880ea c4b0fb e6dcff ffffff');
export const NIGHT = ramp('08060f 141024 241c40 3b2f66 594a92 8172bf b5a9e4 ece6ff');
export const GEARS = ramp('140d08 2b1c0f 4b3218 735022 9f7431 c69b48 e4c574 f8eab4');

/** Water that has stood in the mortar for a long time. */
const weeping = (f: Body, r: Ramp, n: number): Body => Object.assign(((c, rand, other) => {
  f(c, rand, other);
  for (let k = 0; k < n; k++) { const x = rand() * B; const y = rand() * B; const l = 8 + rand() * 22; for (let j = 0; j < l; j++) if (rand() > j / l / 1.6) { c.put(x + (rand() < 0.1 ? 1 : 0), y + j, r, c.at(x, y + j) + 0.2, -0.05 - (j / l) * 0.1); } }
}) as Body, { wild: true });
/** Teeth of wheels and lengths of rail lying in the rubble of the Quarter. */
const strewn = (f: Body): Body => Object.assign(((c, rand, other) => {
  f(c, rand, other);
  for (let k = 0; k < 5; k++) {
    const x = rand() * B; const y = rand() * B; const R = 4 + rand() * 5;
    for (let a = 0; a < 6.283; a += 0.04) { const tooth = Math.sin(a * 9) > 0 ? 1.6 : 0; for (let q = R - 2.4; q < R + tooth; q += 0.6) c.put(x + Math.cos(a) * q, y + Math.sin(a) * q, GEARS, 1.4, -0.12); }
    for (let a = 0; a < 6.283; a += 1.571) for (let q = 0; q < R - 2; q += 0.6) c.put(x + Math.cos(a + k) * q, y + Math.sin(a + k) * q, GEARS, 1, -0.16);
  }
}) as Body, { wild: true });
/** Faces that were nearly remembered, pressed into the rock from behind. */
const faces = (f: Body, r: Ramp): Body => Object.assign(((c, rand, other) => {
  f(c, rand, other);
  for (let k = 0; k < 7; k++) {
    const x = rand() * B; const y = rand() * B; const R = 5 + rand() * 5;
    for (let j = -R * 1.3; j <= R * 1.3; j++) for (let i = -R; i <= R; i++) { const q = Math.hypot(i / R, j / (R * 1.3)); if (q > 1) continue; const eye = Math.hypot(Math.abs(i) - R * 0.38, (j + R * 0.2) * 1.5) < R * 0.24; const mouth = Math.abs(j - R * 0.62) < 1 && Math.abs(i) < R * 0.3; c.put(x + i, y + j, r, (1 - q * q) * 4 - (eye ? 2.4 : 0) - (mouth ? 1.4 : 0), eye ? -0.14 : -0.02); }
  }
}) as Body, { wild: true });

type M = Mass;
export const GROUNDS: readonly M[] = [
  { id: 'mead', ramp: LAND.mead, body: earth(LAND.mead, { stones: 15, roots: 5, beds: 4 }), top: grass(GREEN, { tall: 8, thick: 1.5, fringe: 6, bloom: BLUE, blooms: 0.1 }), under: 'roots', rag: 1.4 },
  { id: 'rust', ramp: LAND.rust, body: earth(LAND.rust, { stones: 12, roots: 8, beds: 5 }), top: over(grass(RUSTY, { tall: 7, thick: 1.3, fringe: 6, bloom: GOLDEN, blooms: 0.08 }), litter(RUSTY, 9, { rise: 2, size: 0.9 })), under: 'roots', rag: 1.5 },
  { id: 'frost', ramp: LAND.frost, body: crag(LAND.frost, { size: 27, tilt: 0.95 }), top: over(grass(FROSTGRASS, { tall: 5, thick: 0.35, fringe: 1 }), snow(ramp('26375a 3f5a82 5e7da6 83a3c6 abc6df cfe0ee eaf3f8 ffffff'))), under: 'drip', rag: 1.4 },
  { id: 'mire', ramp: LAND.mire, body: earth(LAND.mire, { stones: 8, roots: 13, beds: 7, stone: SOIL.crown }), top: over(grass(FEN, { tall: 7, thick: 1, fringe: 10, lean: 1, bloom: GOLDEN, blooms: 0.05 }), litter(MOSS, 4)), under: 'roots', rag: 1.7 },
  { id: 'ribs', ramp: LAND.ribs, body: earth(LAND.ribs, { stones: 6, roots: 0, bones: 20, beds: 5 }), top: over(grass(PALE, { tall: 6, thick: 0.7, fringe: 4 }), broken(LAND.ribs, { bones: 0.9, dust: LAND.ribs })), under: 'fang', rag: 1.5 },
  { id: 'glass', ramp: LAND.glass, body: crag(LAND.glass, { size: 19, tilt: 1.35, glow: GLOW, heat: -0.05 }), top: over(broken(LAND.glass, { dust: ramp('3c5562 547381 7293a0 97b4bd c1d6da dfeaea f2f8f6 ffffff') }), crystals(GLOW, 0.8)), under: 'fang', rag: 1.3 },
  { id: 'petal', ramp: LAND.petal, body: earth(LAND.petal, { stones: 9, roots: 10, beds: 4 }), top: over(grass(ramp('16241c 24402b 37603a 53834a 7aa65f a5c67e d0e0a6 f3f6d4'), { tall: 6, thick: 1.2, fringe: 5, bloom: PINK, blooms: 0.3 }), litter(PINK, 12, { rise: 1.5, size: 0.8 })), under: 'roots', rag: 1.5 },
  { id: 'cinder', ramp: LAND.cinder, body: crag(LAND.cinder, { size: 21, glow: EMBERGLASS, heat: 0.07 }), top: over(broken(LAND.cinder, { glow: EMBERGLASS, spikes: 0.4, dust: ramp('17171b 25252a 37373d 4c4c53 66666d 85858b a6a6aa c9c9ca') })), under: 'fang', rag: 1.3 },
  { id: 'rootway', ramp: LAND.root, body: earth(LAND.root, { stones: 20, stone: STONE.pit, roots: 24, beds: 5, lumps: 1.2 }), top: over(broken(LAND.root), grass(MOSS, { tall: 4, thick: 0.45, fringe: 3 })), under: 'roots', rag: 1.7 },
  { id: 'cistern', ramp: LAND.cistern, body: weeping(crag(LAND.cistern, { size: 23, tilt: 0.7 }), FEN, 22), top: over(broken(LAND.cistern), grass(FEN, { tall: 3, thick: 0.35, fringe: 5 })), under: 'drip', rag: 1.3 },
  { id: 'lantern', ramp: LAND.lantern, body: crag(LAND.lantern, { size: 25, glow: GLOW, heat: -0.09 }), top: over(broken(LAND.lantern), grass(GLOW, { tall: 4, thick: 0.4, fringe: 2 }), crystals(DEEPGLOW, 0.35)), under: 'fang', rag: 1.4 },
  { id: 'kiln', ramp: LAND.kiln, body: crag(LAND.kiln, { size: 18, glow: EMBERGLASS, heat: 0.03, tilt: 1.2 }), top: over(broken(LAND.kiln, { glow: EMBERGLASS, spikes: 0.8 })), under: 'fang', rag: 1.2 },
  { id: 'quarter', ramp: LAND.quarter, body: strewn(masonry(LAND.quarter, 62, { high: [9, 16], long: [14, 34], worn: 1, uneven: 2, moss: 0.05 })), top: over(flags(LAND.quarter, { worn: 1, pattern: 'key' }), litter(GEARS, 2)), under: 'corbel', rag: 1 },
  { id: 'quiet', ramp: LAND.quiet, body: faces(crag(LAND.quiet, { size: 30, tilt: 0.5 }), LAND.quiet), top: over(broken(LAND.quiet), crystals(NIGHT, 0.3)), under: 'drip', rag: 1.2 },
  { id: 'edge', ramp: ramp('000000 020204 040408 07070c 0a0a11 0e0e17 14141f 1c1c2a'), body: crag(ramp('000000 020204 040408 07070c 0a0a11 0e0e17 14141f 1c1c2a'), { size: 34 }), top: broken(ramp('000000 020204 040408 07070c 0a0a11 0e0e17 14141f 1c1c2a')), under: 'drip', rag: 1 },
  { id: 'earth', ramp: SOIL.dug, body: earth(SOIL.dug, { stones: 10, roots: 1, beds: 8, lumps: 0.6 }), top: over(broken(SOIL.dug), grass(GREEN, { tall: 3, thick: 0.35, fringe: 2 })), under: 'roots', rag: 1.2 },
  { id: 'rubble', ramp: SOIL.slate, body: earth(SOIL.slate, { stones: 60, roots: 0, beds: 3, lumps: 1.4 }), top: broken(SOIL.slate), under: 'fang', rag: 1.3 },
  { id: 'sand', ramp: LAND.sand, body: earth(LAND.sand, { stones: 5, roots: 0, beds: 11, lumps: 0.5 }), top: over(broken(LAND.sand, { dust: LAND.sand })), under: 'drip', rag: 1 },
];
export const GROUND_COLS = 6;

// ── What is built ───────────────────────────────────────────────────────────
export const MAT: Readonly<Record<string, Ramp>> = {
  timber: ramp('150b08 2a1810 442a1b 62402a 81593a a17650 c39a70 e0c39b'),
  stone: ramp('0f1016 1d1e27 30313d 484a58 656776 858895 a7aab4 cccfd4'),
  bone: ramp('1c1712 352c22 554937 7a6b52 a09071 c3b592 dfd5b8 f6f0de'),
  copper: ramp('1c0c08 381a10 5e2f1c 8a4a2b b56b3c d6915a efbb86 fde3bd'),
  iron: ramp('0c0e13 191d25 2b313c 414a57 5b6675 7b8794 a0abb5 cbd3d9'),
  silver: ramp('12162a 252c46 414b69 65718f 8e9ab4 b5c0d3 d8dfea f7f9fc'),
  ember: ramp('150707 2a0f0b 47190f 6d2814 95401c b85f2b d98a48 f5c284'),
  gilded: ramp('1e1108 3d2510 67421a 956527 bd8b3a dcb158 f1d587 fff4c6'),
  crimson: ramp('19040b 340916 590f22 861a33 b53148 d9566a f08d98 ffd0d2'),
  basalt: ramp('08080c 121218 1f1f28 2f2f3b 434351 5c5b6a 7c7a88 a3a1ac'),
  obsidian: ramp('07040e 110b1f 1f1537 332455 4f3a7c 7258a7 a488d3 dccdf6'),
  gatesteel: ramp('081014 102027 1e363f 31525c 4a737c 6d98a0 9dc3c7 daf0ee'),
};
/** What the trims of each are made of. */
export const TRIM: Readonly<Record<string, Ramp>> = { timber: IRON, stone: MAT.stone!, bone: MAT.bone!, copper: ramp('0a1c18 12322a 1f5145 337564 519a83 7cbda1 aedcc0 e2f6e2'), iron: MAT.iron!, silver: ramp('0b1a3a 183063 2a5296 487ac2 7aa8e2 b0d0f6 dcecff ffffff'), ember: EMBERGLASS, gilded: ramp('2a0a10 50131d 7e2230 ab3b43 cf6260 e99a8c f9cfbc fff2e4'), crimson: GOLD, basalt: EMBERGLASS, obsidian: NIGHT, gatesteel: GLOW };
type Carve = (c: Carving, rand: () => number) => void;

/** Boards laid along, each with its own grain, nailed at their ends. */
const boards = (r: Ramp, o: { high?: number; long?: number; upright?: boolean; nails?: Ramp; gap?: number } = {}): Carve => (c, rand) => {
  const { high = 8, long = 48, upright = false, nails = IRON, gap = 1.6 } = o;
  for (let row = 0; row < B / high; row++) {
    const shift = ((row * 5) % 3) * (long / 3);
    for (let k = 0; k * long < B; k++) {
      const lift = (rand() - 0.5) * 0.8;
      const tone = (rand() - 0.5) * 0.12;
      const knot = rand() < 0.4 ? [6 + rand() * (long - 12), high / 2 + (rand() - 0.5) * 2] : null;
      for (let i = 0; i < long; i++) for (let j = 0; j < high; j++) {
        const u = shift + k * long + i;
        const v = row * high + j;
        const [x, y] = upright ? [v, u] : [u, v];
        const seam = j === high - 1 || i === long - 1;
        const g = c.rough(upright ? x * 2.4 : x * 0.3, upright ? y * 0.3 : y * 2.4, 5, 2);
        const d = knot ? Math.hypot((i - knot[0]!) * 0.6, j - knot[1]!) : 9;
        c.put(x, y, r, seam ? -gap : lift + g * 1.5 + (j === 0 ? 0.6 : 0) - (d < 1.6 ? 0.8 : 0), seam ? -0.2 : tone + (d < 1.2 ? -0.22 : d < 2.6 ? 0.06 : 0) + (g > 0.18 ? -0.07 : 0));
      }
      for (const i of [3, long - 5]) { const u = shift + k * long + i; const v = row * high + Math.floor(high / 2) - 1; const [x, y] = upright ? [v, u] : [u, v]; c.put(x, y, nails, 2.4, 0.2); }
    }
  }
};
/** Beaten plates on a grid of tiles, with rivets and a mark in the middle. */
const plates = (r: Ramp, trim: Ramp, o: { w?: number; h?: number; mark?: 'none' | 'lozenge' | 'ring' | 'cross' | 'eye' | 'wave'; rivets?: boolean; dent?: number; band?: boolean } = {}): Carve => (c, rand) => {
  const { w = 16, h = 16, mark = 'none', rivets = true, dent = 0.6, band = false } = o;
  for (let Y = 0; Y < B; Y += h) for (let X = 0; X < B; X += w) {
    const tone = (rand() - 0.5) * 0.09;
    const lean = (rand() - 0.5) * 0.06;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const e = Math.min(i, j, w - 1 - i, h - 1 - j);
      const x = X + i;
      const y = Y + j;
      const seam = i === w - 1 || j === h - 1;
      let z = seam ? -1.4 : e === 0 ? 0.4 : e === 1 ? 1.4 : 1 + c.rough(x, y, 6) * dent + (i - w / 2) * lean;
      let t = seam ? -0.18 : tone;
      let q = r;
      const cx = i - (w - 1) / 2;
      const cy = j - (h - 1) / 2;
      const d = Math.hypot(cx, cy);
      if (mark === 'lozenge') { const m = Math.abs(cx) + Math.abs(cy); if (m < 3.6) { q = trim; z += 1.6 - m * 0.4; t += 0.06; } else if (m < 5) { z -= 0.9; t -= 0.1; } }
      if (mark === 'ring') { if (Math.abs(d - 4) < 0.8) { q = trim; z -= 0.5; t += 0.1; } else if (d < 1.2) { q = trim; z += 0.8; t += 0.14; } }
      if (mark === 'cross' && Math.min(Math.abs(cx), Math.abs(cy)) < 1 && d < 5) { q = trim; z += 0.8; }
      if (mark === 'eye') { const m = Math.hypot(cx * 0.62, cy * 1.2); if (m < 3.2) { q = trim; z += m < 1.3 ? 1.6 : -0.6; t += m < 1.3 ? 0.2 : -0.06; } }
      if (mark === 'wave' && Math.abs(cy - Math.sin((x / 16) * 6.283) * 2.4) < 1) { z -= 0.8; t -= 0.1; }
      if (band && (j === 3 || j === h - 5)) { q = trim; z += 0.5; }
      c.put(x, y, q, z, t);
    }
    if (rivets) for (const [i, j] of [[2, 2], [w - 4, 2], [2, h - 4], [w - 4, h - 4]] as const) { c.put(X + i, Y + j, r, 3, 0.26); c.put(X + i + 1, Y + j + 1, r, -0.2, -0.2); }
  }
};
/** Bones laid like firewood, a skull where one was to hand. */
const bones = (rows: number): Carve => (c, rand) => {
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) c.put(x, y, BONE, -2 + c.rough(x, y, 4), -0.26);
  const high = B / rows;
  for (let k = 0; k < rows; k++) for (let x = (k % 2) * 8; x < B + 8; ) {
    if (rows < 12 && rand() < 0.18) { skull(c, x % B, k * high + high / 2 - 3, 2, rand, 0.02); x += 11; continue; }
    const l = 12 + Math.floor(rand() * 8);
    for (let i = 0; i < l; i++) { const end = Math.min(i, l - 1 - i); const R = end < 2 ? high * 0.46 : high * 0.34; for (let j = -R; j <= R; j++) c.put(x + i, k * high + high / 2 + j, MAT.bone!, Math.sqrt(Math.max(0, 1 - (j / R) ** 2)) * 2.4, (rand() - 0.5) * 0.04 + (end < 1 ? -0.08 : 0)); }
    x += l + 1;
  }
};
/** Six-sided columns seen from the front, broken at different heights. */
const columns = (r: Ramp, glow: Ramp): Carve => (c, rand) => {
  for (let k = 0; k * 8 < B; k++) {
    let y = -Math.floor(rand() * 20);
    while (y < B) {
      const l = 14 + Math.floor(rand() * 22);
      const tone = (rand() - 0.5) * 0.12;
      for (let j = 0; j < l; j++) for (let i = 0; i < 8; i++) {
        const cut = j === l - 1;
        const z = i === 7 ? -1.4 : i < 2 ? 0.6 + i * 0.7 : i < 5 ? 2 : 2 - (i - 4) * 0.8;
        const hot = cut && c.rough(k * 9 + i, y, 14, 2) > 0.14;
        c.put(k * 8 + i, y + j, hot ? glow : r, cut ? -0.8 : z + c.rough(k * 8 + i, y + j, 5) * 0.6, hot ? 0.1 : tone + (i === 7 ? -0.16 : j === 0 ? 0.1 : 0) - (cut ? 0.12 : 0));
      }
      y += l;
    }
  }
};
const fine = (r: Ramp, seed: number, o: { h?: number; w?: number; worn?: number; uneven?: number; moss?: number } = {}): Carve => (c) => {
  const { h = 8, w = 16, worn = 0.25, uneven = 0.8, moss = 0 } = o;
  ashlar(c, r, 0, 0, B, B, { wrap: true, seed, high: [h, h], long: [w, w], worn, uneven, joint: 1.6 });
  if (moss) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const k = c.rough(x + 500, y, 15, 3); if (k > 0.5 - moss) c.put(x, y, MOSS, c.at(x, y) + 0.5, -0.1); }
};
/** Round stones as they came from the field, bedded in clay. */
const cobbles = (r: Ramp, mortar: Ramp, size: number): Carve => (c, rand) => {
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) c.put(x, y, mortar, -1.6 + c.rough(x, y, 4) * 0.8, -0.16);
  for (let row = 0; row * size < B; row++) for (let k = 0; k * size * 1.35 < B - 2; k++) {
    const x = (k + (row % 2) * 0.5) * size * 1.35 + size * 0.7 + (rand() - 0.5) * 2;
    const y = row * size + size / 2 + (rand() - 0.5) * 1.4;
    const rx = size * (0.56 + rand() * 0.12);
    const ry = size * (0.42 + rand() * 0.08);
    const t = (rand() - 0.5) * 0.2;
    for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) { const q = (Math.abs(i / rx) ** 2.4 + Math.abs(j / ry) ** 2.4); if (q < 1) c.put(x + i, y + j, r, Math.sqrt(1 - q) * 2.6 + c.rough(x + i, y + j, 4) * 0.5, t); }
  }
};
const thatch = (r: Ramp): Carve => (c, rand) => {
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const row = Math.floor(y / 8); const f = (y % 8) / 8; const s = c.rough(x * 3.2, y * 0.5 + row * 60, 4, 2); c.put(x, y, r, 1.6 - f * 1.6 + s * 1.6, 0.1 - f * 0.26 + s * 0.24 + (rand() < 0.03 ? 0.14 : 0)); }
};
const tiles = (r: Ramp, o: { w?: number; h?: number; round?: boolean; ridge?: boolean; tint?: Ramp } = {}): Carve => (c, rand) => {
  const { w = 8, h = 8, round = true, ridge = false, tint } = o;
  for (let row = 0; row * h < B; row++) for (let k = 0; k * w < B; k++) {
    const t = (rand() - 0.5) * 0.16;
    const X = k * w + (row % 2) * (w / 2);
    const other = tint && rand() < 0.2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w - 0.5;
      const lip = round ? h - 1 - Math.round(u * u * 4 * 2.4) : h - 1;
      const under = j > lip;
      const z = under ? -0.6 : ridge ? Math.cos(u * 3.14) * 2 : 1 + (j / h) * 1.4;
      c.put(X + i, row * h + j, other && !under ? tint : r, i === w - 1 ? z - 1 : z, t - (i === w - 1 ? 0.12 : 0) + (j === lip ? 0.12 : 0) - (under ? 0.16 : 0) - (j === 0 ? 0.14 : 0));
    }
  }
};
const hedge: Carve = (c, rand) => {
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) c.put(x, y, GREEN, c.rough(x, y, 5, 2) * 5, -0.12 + c.rough(x + 60, y, 18, 2) * 0.2);
  for (let k = 0; k < 2100; k++) { const x = rand() * B; const y = rand() * B; const t = (rand() - 0.42) * 0.36; c.put(x, y, GREEN, 3, t); c.put(x + 1, y, GREEN, 2.6, t - 0.08); }
  for (let k = 0; k < 40; k++) { const x = rand() * B; const y = rand() * B; c.put(x, y, PINK, 4, 0.2); c.put(x + 1, y, PINK, 4, 0); c.put(x, y + 1, PINK, 4, 0); }
};
const facets = (r: Ramp, size: number, glow?: Ramp): Carve => (c, rand) => { crag(r, { size, tilt: 1.5, ...(glow ? { glow, heat: -0.08 } : {}) })(c, rand); const g = 16; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (x % g === g - 1 || y % g === g - 1) c.nudge(x, y, -0.8, -0.1); };
const starry: Carve = (c, rand) => { plates(NIGHT, GOLD, { w: 32, h: 32, mark: 'none', rivets: false, dent: 1.4 })(c, rand); for (let k = 0; k < 90; k++) { const x = rand() * B; const y = rand() * B; const big = rand() < 0.2; c.put(x, y, GOLDEN, 3, 0.4); if (big) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) c.put(x + i, y + j, GOLDEN, 3, 0); } };

/** A made top: one line of light, a lip a tile's sixth deep, and nothing that hangs over. */
const lip = (r: Ramp, o: { deep?: number; proud?: number; dots?: Ramp; step?: number } = {}): Top => (c, x0, x1, y, _rand, open) => {
  const { deep = 4, proud = 1, dots, step = 8 } = o;
  for (let x = x0; x < x1; x++) for (let j = 1 - proud; j < deep; j++) {
    const e = Math.min(open.l ? x - x0 : 9, open.r ? x1 - 1 - x : 9);
    if (j < 1 && e < 1) continue;
    const seam = ((x % 16) + 16) % 16 === 15;
    c.put(x, y + j, dots && j === 2 && x % step === 3 ? dots : r, (j === deep - 1 ? 1 : 3.4) - (seam ? 1.2 : 0), (j <= 1 - proud ? 0.3 : j === deep - 1 ? -0.2 : 0.06) - (seam ? 0.12 : 0));
  }
};
const block = (id: string, r: Ramp, body: Carve, top: Top, more: Partial<M> = {}): M => ({ id, ramp: r, body: body as Body, top, under: 'drip', rag: 0, insets: 'none', ...more });
const K = MAT as Record<string, Ramp>;
export const BLOCKS: readonly M[] = [
  block('timber', K.timber!, boards(K.timber!, { high: 8, long: 32 }), lip(K.timber!, { deep: 5, dots: IRON, step: 16 })),
  block('stone', K.stone!, fine(K.stone!, 71, { h: 16, w: 16, worn: 0.5, uneven: 1.3 }), lip(K.stone!, { deep: 5 })),
  block('bone', K.bone!, bones(16), lip(K.bone!, { deep: 4 })),
  block('copper', K.copper!, plates(K.copper!, TRIM.copper!, { mark: 'lozenge' }), lip(K.copper!, { dots: TRIM.copper!, step: 8 })),
  block('iron', K.iron!, plates(K.iron!, K.iron!, { mark: 'cross', dent: 1 }), lip(K.iron!, { dots: K.iron!, step: 4 })),
  block('silver', K.silver!, plates(K.silver!, TRIM.silver!, { mark: 'ring', rivets: false, dent: 0.3 }), lip(K.silver!, { dots: TRIM.silver!, step: 8 })),
  block('ember', K.ember!, (c, rand) => crag(K.ember!, { size: 15, glow: EMBERGLASS, heat: 0.16 })(c, rand), lip(K.ember!, { dots: EMBERGLASS, step: 8 })),
  block('gilded', K.gilded!, plates(K.gilded!, TRIM.gilded!, { mark: 'lozenge', rivets: false, dent: 0.3, band: true }), lip(K.gilded!, { dots: TRIM.gilded!, step: 16 })),
  block('crimson', K.crimson!, facets(K.crimson!, 13), lip(K.crimson!, { dots: GOLD, step: 16 })),
  block('basalt', K.basalt!, columns(K.basalt!, EMBERGLASS), lip(K.basalt!, { deep: 5 })),
  block('obsidian', K.obsidian!, facets(K.obsidian!, 15, NIGHT), lip(K.obsidian!, { deep: 3 })),
  block('gatesteel', K.gatesteel!, plates(K.gatesteel!, GLOW, { w: 32, h: 32, mark: 'ring', dent: 0.4, band: true }), lip(K.gatesteel!, { dots: GLOW, step: 8 })),
  block('stone-brick', K.stone!, fine(K.stone!, 81, { h: 8, w: 16, worn: 0.3 }), lip(K.stone!, { deep: 4 })),
  block('bone-brick', K.bone!, (c, rand) => { fine(K.bone!, 82, { h: 16, w: 16, worn: 0.1, uneven: 0.6 })(c, rand); for (let y = 0; y < B; y += 16) for (let x = 0; x < B; x += 16) if ((x + y) % 32 === 0) skull(c, x + 3, y + 3, 2.6, rand, -0.02); else longBone(c, x + 2, y + 6, 11, 2.4, 0.02); }, lip(K.bone!, { deep: 4 })),
  block('copper-brick', K.copper!, tiles(K.copper!, { w: 8, h: 8, tint: TRIM.copper! }), lip(TRIM.copper!, { deep: 4 })),
  block('iron-brick', K.iron!, fine(K.iron!, 84, { h: 8, w: 16, worn: 0.05, uneven: 0.4 }), lip(K.iron!, { dots: K.iron!, step: 8 })),
  block('silver-brick', K.silver!, fine(K.silver!, 85, { h: 8, w: 16, worn: 0.02, uneven: 0.5 }), lip(TRIM.silver!, { deep: 3 })),
  block('ember-brick', K.ember!, (c, rand) => { ashlar(c, K.ember!, 0, 0, B, B, { wrap: true, seed: 86, high: [8, 8], long: [16, 16], worn: 0.2, uneven: 0.8, joint: 1.6 }); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (y % 8 === 7 && c.rough(x, y, 12, 2) > -0.05) c.put(x, y, EMBERGLASS, -1, 0.1 + rand() * 0.08); }, lip(K.ember!, { dots: EMBERGLASS, step: 16 })),
  block('gilded-brick', K.gilded!, fine(K.gilded!, 87, { h: 8, w: 16, worn: 0.02, uneven: 0.6 }), lip(TRIM.gilded!, { deep: 3 })),
  block('crimson-brick', K.crimson!, tiles(K.crimson!, { w: 16, h: 8, round: false }), lip(GOLD, { deep: 3 })),
  block('basalt-brick', K.basalt!, fine(K.basalt!, 89, { h: 16, w: 32, worn: 0.3, uneven: 1 }), lip(K.basalt!, { deep: 4 })),
  block('obsidian-brick', K.obsidian!, fine(K.obsidian!, 90, { h: 16, w: 16, worn: 0.05, uneven: 1.2 }), lip(NIGHT, { deep: 3 })),
  block('gatesteel-brick', K.gatesteel!, plates(K.gatesteel!, GLOW, { w: 16, h: 8, rivets: false, mark: 'none' }), lip(K.gatesteel!, { dots: GLOW, step: 16 })),
  block('glass', GLOW, (c) => { for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const i = x % 16; const j = y % 16; const e = Math.min(i, j, 15 - i, 15 - j); c.put(x, y, LAND.glass, e === 0 ? 2.4 : 0, e === 0 ? 0.1 : (i + j) % 16 < 3 ? 0.34 : 0.16); } }, lip(LAND.glass, { deep: 2 })),
  block('plaster', ramp('4a4038 6b5e50 8f806b b3a288 d0c1a4 e4d8be f3ebd8 ffffff'), (c, rand) => { const r = ramp('4a4038 6b5e50 8f806b b3a288 d0c1a4 e4d8be f3ebd8 ffffff'); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) c.put(x, y, r, c.rough(x, y, 9, 3) * 1.4, 0.2 + c.rough(x + 40, y, 22, 2) * 0.12); for (let k = 0; k < 5; k++) { let x = rand() * B; let y = rand() * B; for (let q = 0; q < 14; q++) { c.nudge(x, y, -0.6, -0.12); x += rand() * 2 - 1; y += 1; } } }, lip(ramp('4a4038 6b5e50 8f806b b3a288 d0c1a4 e4d8be f3ebd8 ffffff'), { deep: 3 })),
  block('cobble', K.stone!, cobbles(ramp('14120f 26221d 3b362e 545046 706b5e 8e897a adaa9b d0cec0'), ramp('120e0b 221b15 372d23 4e4234 675847 81715d 9e8f79 beb19a'), 10), lip(ramp('14120f 26221d 3b362e 545046 706b5e 8e897a adaa9b d0cec0'), { deep: 4 })),
  block('hedge', GREEN, hedge, grass(GREEN, { tall: 2, thick: 1.4, fringe: 2 }), { rag: 0.8, under: 'drip' }),
  block('lamp', GOLDEN, (c, rand) => { plates(ramp('5a3a18 8a5e24 bb8a38 e0b656 f6d984 fff0b8 fffbe0 ffffff'), GOLD, { mark: 'none', rivets: false, dent: 0.8 })(c, rand); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const d = Math.hypot((x % 16) - 7.5, (y % 16) - 7.5); if (d < 6) c.nudge(x, y, 0, 0.26 - d * 0.03); } }, lip(GOLD, { deep: 3 })),
  block('star', NIGHT, starry, lip(GOLDEN, { deep: 2 })),
  block('path', LAND.quarter, cobbles(LAND.quarter, LAND.root, 8), flags(ramp('1a1613 2e2822 473f36 645a4d 827766 a19680 c0b69d ded6bf'), { worn: 0.5, t: 0.08 })),
  block('ruin', STONE.cryptNear, fine(STONE.cryptNear, 97, { h: 8, w: 16, worn: 1, uneven: 1.7, moss: 0.12 }), broken(STONE.cryptNear)),
  block('vault', STONE.oath, (c, rand) => { ashlar(c, STONE.oath, 0, 0, B, B, { wrap: true, seed: 98, high: [16, 16], long: [32, 32], worn: 0.04, uneven: 0.5, joint: 1.8 }); for (let y = 0; y < B; y += 32) for (let x = 0; x < B; x += 32) for (let a = 0; a < 6.283; a += 0.06) { const m = Math.cos(a * 4) > -0.7; if (m) c.put(x + 16 + Math.cos(a) * 5, y + 16 + Math.sin(a) * 5, NIGHT, 0.4, 0.14 + rand() * 0.04); } }, lip(STONE.oath, { deep: 4, dots: NIGHT, step: 16 })),
  block('thatch', LEAVES.f ?? PALE, thatch(ramp('1e130b 38240f 5a3c17 7f5a22 a57c33 c6a04d e0c377 f5e3ac')), lip(ramp('1e130b 38240f 5a3c17 7f5a22 a57c33 c6a04d e0c377 f5e3ac'), { deep: 5 })),
  block('clay', K.copper!, tiles(ramp('1f0c09 3b1711 5f271b 863c28 aa573a c97955 e2a27e f6d0b2'), { w: 8, h: 8, ridge: true }), lip(ramp('1f0c09 3b1711 5f271b 863c28 aa573a c97955 e2a27e f6d0b2'), { deep: 5 })),
  block('slate', K.basalt!, tiles(ramp('0c0f17 171c28 262e3e 384256 4e5b71 69788e 8c9aad b6c1cd'), { w: 8, h: 8, round: false }), lip(ramp('0c0f17 171c28 262e3e 384256 4e5b71 69788e 8c9aad b6c1cd'), { deep: 4 })),
  block('copper-roof', TRIM.copper!, tiles(TRIM.copper!, { w: 16, h: 16, round: false, ridge: false }), lip(TRIM.copper!, { deep: 4 })),
  block('glass-roof', GLOW, (c) => { for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const bar = x % 16 === 0 || y % 16 === 0; c.put(x, y, bar ? K.iron! : LAND.glass, bar ? 2 : 0, bar ? 0.1 : (x + y) % 16 < 3 ? 0.36 : 0.2); } }, lip(K.iron!, { deep: 2 })),
];
export const BLOCK_COLS = 6;

// ── Behind the rooms ────────────────────────────────────────────────────────
export const WALL_SIZE = 64;
/** Pushes a picture back into the wall: darker, cooler, flatter. */
export function recede(p: Pixmap, k: number, to: Color = hex('#0d0c16'), flat = 0.25): Pixmap {
  const out = new Pixmap(p.w, p.h);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const c = p.get(x, y);
    if (!(c & 255)) continue;
    const l = (((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.59 + ((c >>> 8) & 255) * 0.11) / 255;
    const m = mix(c, to, Math.min(0.92, k + (l - 0.3) * flat));
    out.put(x, y, withAlpha(m, c & 255));
  }
  return out;
}
export const DAMASK: Readonly<Record<string, Ramp>> = {
  red: ramp('1c070c 330d15 501622 702433 8f3a45 ac5a5e c98683 e6b9b0'), blue: ramp('08101f 101d36 1b3054 2c4876 43659a 6488b8 93b0d3 c9dbea'),
  green: ramp('08140f 10261b 1b3d2b 2c583e 447656 659673 94b798 c8dac1'), violet: ramp('120a1e 211334 362150 513571 704f94 9370b3 bb9dd0 e2cfe9'),
};
/** Paper with a figure that comes back, a rail at the foot and boards below it. */
const papered = (r: Ramp): Carve => (c) => {
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const u = ((x + (Math.floor(y / 16) % 2) * 8) % 16) - 7.5;
    const v = (y % 16) - 7.5;
    const a = Math.atan2(v, u);
    const d = Math.hypot(u, v * 0.8);
    const petal = d < 3 + Math.cos(a * 4) * 2.2;
    const heart = d < 1.3;
    const stem = Math.abs(u) < 0.8 && Math.abs(v) > 4.5;
    c.put(x, y, r, 0.2 + c.rough(x, y, 20, 2) * 0.4, (heart ? 0.24 : petal ? 0.1 : stem ? 0.06 : -0.08) + (x % 16 === 0 ? -0.04 : 0));
  }
};
const books: Carve = (c, rand) => {
  const spines = [DAMASK.red!, DAMASK.blue!, DAMASK.green!, DAMASK.violet!, K.timber!, K.bone!];
  for (let y = 0; y < B; y += 16) {
    for (let x = 0; x < B; x++) { for (let j = 0; j < 13; j++) c.put(x, y + j, K.timber!, -3, -0.4); for (let j = 13; j < 16; j++) c.put(x, y + j, K.timber!, 2.4 - (j - 13) * 0.6, j === 13 ? 0.2 : -0.04); }
    for (let x = 1; x < B; ) {
      const w = 2 + Math.floor(rand() * 3); const h = 8 + Math.floor(rand() * 5); const r = spines[Math.floor(rand() * spines.length)]!; const gap = rand() < 0.08 ? 4 : 0; const t = (rand() - 0.5) * 0.1;
      if (!gap) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const band = j === 2 || j === h - 3; c.put(x + i, y + 12 - j, band ? GOLD : r, i === 0 ? 0.4 : i === w - 1 ? 0 : 1, (band ? -0.06 : t) + (i === w - 1 ? -0.14 : 0)); }
      x += w + gap;
    }
  }
};
const panels = (r: Ramp): Carve => (c, rand) => {
  boards(r, { high: 16, long: 64, upright: true })(c, rand);
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (y % 64 > 57 || y % 64 < 3) { const j = y % 64; c.put(x, y, r, j === 58 || j === 2 ? 1.4 : 2.6, j === 58 || j === 0 ? 0.12 : 0); }
};
/** Lime plaster between dark beams. */
const framed: Carve = (c, rand) => {
  const lime = ramp('4a4038 6b5e50 8f806b b3a288 d0c1a4 e4d8be f3ebd8 ffffff');
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const u = x % 64;
    const v = y % 64;
    const slant = Math.abs(u - v) < 4.5 && u > 5 && v > 5;
    const beam = u < 6 || v < 6 || slant;
    if (beam) c.put(x, y, K.timber!, 2.2 + c.rough(u < 6 ? x * 2 : x * 0.4, u < 6 ? y * 0.4 : y * 2, 5) * 1.2, -0.06);
    else c.put(x, y, lime, c.rough(x, y, 9, 3) * 1.2, 0.02 + (rand() - 0.5) * 0.02);
  }
};
interface Back { readonly id: string; readonly body: Carve; readonly k: number; readonly to?: Color }
export const BACKS: readonly Back[] = [
  { id: 'timber', body: panels(K.timber!), k: 0.42 }, { id: 'stone', body: fine(K.stone!, 101, { h: 16, w: 32, worn: 0.4 }), k: 0.46 }, { id: 'bone', body: bones(12), k: 0.5 },
  { id: 'copper', body: tiles(TRIM.copper!, { w: 16, h: 16, tint: K.copper! }), k: 0.44 }, { id: 'iron', body: plates(K.iron!, K.iron!, { w: 32, h: 32, mark: 'none', dent: 1 }), k: 0.42 }, { id: 'silver', body: plates(K.silver!, TRIM.silver!, { w: 32, h: 32, mark: 'ring', rivets: false }), k: 0.5 },
  { id: 'ember', body: (c, rand) => crag(K.ember!, { size: 20, glow: EMBERGLASS, heat: 0.02 })(c, rand), k: 0.46 }, { id: 'gilded', body: plates(K.gilded!, TRIM.gilded!, { w: 32, h: 32, mark: 'lozenge', rivets: false, band: true }), k: 0.48 }, { id: 'crimson', body: papered(K.crimson!), k: 0.36 },
  { id: 'basalt', body: columns(K.basalt!, K.basalt!), k: 0.3 }, { id: 'obsidian', body: facets(K.obsidian!, 22), k: 0.36 }, { id: 'gatesteel', body: plates(K.gatesteel!, GLOW, { w: 64, h: 32, mark: 'eye', band: true }), k: 0.42 },
  { id: 'plaster', body: framed, k: 0.34 }, { id: 'red', body: papered(DAMASK.red!), k: 0.22 }, { id: 'blue', body: papered(DAMASK.blue!), k: 0.22 }, { id: 'green', body: papered(DAMASK.green!), k: 0.22 }, { id: 'violet', body: papered(DAMASK.violet!), k: 0.22 },
  { id: 'shelf', body: books, k: 0.3 }, { id: 'cobble', body: cobbles(ramp('14120f 26221d 3b362e 545046 706b5e 8e897a adaa9b d0cec0'), ramp('120e0b 221b15 372d23 4e4234 675847 81715d 9e8f79 beb19a'), 10.667), k: 0.42 },
  { id: 'ruin', body: fine(STONE.cryptNear, 111, { h: 16, w: 32, worn: 0.9, uneven: 1.4, moss: 0.08 }), k: 0.5 }, { id: 'vault', body: (c, rand) => { ashlar(c, STONE.vow, 0, 0, B, B, { wrap: true, seed: 112, high: [16, 16], long: [32, 32], worn: 0.05, uneven: 0.4 }); for (let x = 0; x < B; x++) for (const y of [14, 15, 78, 79]) c.put(x, y, GOLD, 1, -0.1 + rand() * 0.04); }, k: 0.44 },
];
export const CLEAR: readonly string[] = ['window', 'lattice', 'glass'];

function clearWall(id: string): Pixmap {
  const p = new Pixmap(WALL_SIZE, WALL_SIZE);
  const c = new Carving(WALL_SIZE, WALL_SIZE, 7, true);
  const wood = K.timber!;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const i = x % 16; const j = y % 16;
    if (id === 'window') { const d = Math.abs(((x + y) % 8) - 4) === 0 || Math.abs((((x - y) % 8) + 8) % 8 - 4) === 0; const edge = i === 0 || j === 0; if (edge) c.put(x, y, wood, 2, 0); else if (d) c.put(x, y, IRON, 1.6, 0.06); }
    if (id === 'lattice') { const a = ((x + y) % 11 + 11) % 11; const b = (((x - y) % 11) + 11) % 11; if (a < 2) c.put(x, y, wood, 1.6, a === 0 ? 0.14 : -0.06); else if (b < 2) c.put(x, y, wood, 0.8, b === 0 ? 0.02 : -0.16); }
    if (id === 'glass') { if (i === 0 || j === 0) c.put(x, y, LAND.glass, 1.6, 0.06); }
  }
  const lit = c.lit({ base: 0.4, seed: 3 });
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    if (id === 'lattice') continue;
    const shine = (x + y) % 32 < 4 || (x + y + 9) % 32 < 1;
    p.put(x, y, withAlpha(shine ? hex('#d8f0f0') : id === 'window' ? hex('#7fb0b4') : hex('#a8d4d8'), shine ? 90 : id === 'window' ? 60 : 34));
  }
  p.blit(recede(lit, 0.2), 0, 0);
  return p;
}
/** Shrinks a 128-pattern to the 64 the wall sheet keeps, by taking its upper left quarter: every pattern above repeats in 64. */
export function paintWalls(): { img: Pixmap; at: Record<string, [number, number]> } {
  const ids = [...GROUNDS.filter((g) => !['earth', 'rubble', 'sand', 'edge'].includes(g.id)).map((g) => `wild-${g.id}`), ...BACKS.map((b) => b.id), ...CLEAR];
  const cols = 8;
  // The natural walls keep all 128, or caves would show their pattern; two cells of 64 each way.
  const at: Record<string, [number, number]> = {};
  const wild = ids.filter((i) => i.startsWith('wild-'));
  const made = ids.filter((i) => !i.startsWith('wild-'));
  const rows = Math.ceil(wild.length / 4) * 2 + Math.ceil(made.length / cols);
  const img = new Pixmap(cols * 64, rows * 64);
  wild.forEach((id, i) => {
    const g = GROUNDS.find((q) => `wild-${q.id}` === id)!;
    const c = new Carving(B, B, 500 + i, true);
    g.body(c, rng(5000 + i * 7));
    const x = (i % 4) * 128; const y = Math.floor(i / 4) * 128;
    img.blit(recede(c.lit({ base: 0.38, gain: 0.34, cast: 0.18, seed: 40 + i }), 0.56, hex('#08070f'), 0.3), x, y);
    at[id] = [x, y];
  });
  const y0 = Math.ceil(wild.length / 4) * 128;
  made.forEach((id, i) => {
    const x = (i % cols) * 64; const y = y0 + Math.floor(i / cols) * 64;
    const b = BACKS.find((q) => q.id === id);
    if (b) { const c = new Carving(B, B, 700 + i, true); b.body(c, rng(7000 + i * 11)); img.blit(recede(c.lit({ base: 0.42, gain: 0.36, cast: 0.2, seed: 60 + i }), b.k, b.to ?? hex('#0f0d18'), 0.2).crop(0, 0, 64, 64), x, y); }
    else img.blit(clearWall(id), x, y);
    at[id] = [x, y];
  });
  return { img, at };
}

// ── What lies in the rock ───────────────────────────────────────────────────
export const ORE_CUTS = 6;
const SEAM: readonly { r: Ramp; as: 'lump' | 'shard' | 'plate' | 'bone' | 'salt' | 'patch' | 'box' }[] = [
  { r: ramp('030305 0b0b10 15161d 22242e 343743 4d515f 727787 a5abb8'), as: 'lump' }, { r: ramp('241009 47200f 74371b a3562b cd7d41 e9a765 f8d09a fff0d0'), as: 'lump' }, { r: ramp('1c1614 382a24 5a4438 7d6656 9c8a7c bab0a8 d8d4d0 f6f5f3'), as: 'plate' },
  { r: K.silver!, as: 'shard' }, { r: EMBERGLASS, as: 'lump' }, { r: ramp('3a220a 684012 9d6a1c cc9630 ebc04f f9e07f fff4b8 ffffff'), as: 'lump' }, { r: K.crimson!, as: 'shard' }, { r: K.obsidian!, as: 'shard' }, { r: ramp('0a2028 143c46 246470 3e929a 6cbfc0 a6e2dc d8f6ee ffffff'), as: 'plate' },
  { r: ramp('24305e 3f529a 6482cc 93b0ec c2d8fb e6f1ff ffffff ffffff'), as: 'shard' }, { r: DEEPGLOW, as: 'shard' }, { r: BONE, as: 'bone' }, { r: ramp('5a5560 7e7a85 a29fa8 c3c1c8 dddce0 f0f0f2 ffffff ffffff'), as: 'salt' }, { r: ramp('3a3008 685810 9a8618 c8b22c e6d650 f6ee8e fffcd0 ffffff'), as: 'plate' },
  { r: ramp('24100c 401e16 643224 8a4c36 ab6c50 c88f70 e0b498 f4dac6'), as: 'patch' }, { r: GOLD, as: 'box' },
];
export function paintSeams(): Pixmap {
  const T = 16;
  const out = new Pixmap(T * ORE_CUTS, T * SEAM.length);
  SEAM.forEach((s, row) => {
    for (let v = 0; v < ORE_CUTS; v++) {
      const rand = rng(1300 + row * 53 + v * 7);
      const c = new Carving(T, T, 90 + row * 9 + v);
      const n = s.as === 'salt' ? 9 : s.as === 'patch' ? 1 : 4 + Math.floor(rand() * 2);
      if (s.as === 'patch') { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) if (Math.hypot((x - 7.5) / 8.6, (y - 7.5) / 8) + c.rough(x, y, 5, 2) * 0.6 < 1) c.put(x, y, s.r, c.rough(x, y, 4, 2) * 3, c.rough(x * 0.4, y * 2, 5) * 0.2); }
      else if (s.as === 'bone') { skull(c, 2 + rand() * 6, 2 + rand() * 5, 3, rand, 0.04); longBone(c, 2, 11, 11, 3, 0.08); }
      else if (s.as === 'box') { for (let y = 5; y < 13; y++) for (let x = 3; x < 13; x++) { const e = Math.min(x - 3, 12 - x, y - 5, 12 - y); c.put(x, y, y === 8 || x === 7 || x === 8 ? GOLD : K.timber!, e === 0 ? 1.4 : 2.6, y === 5 ? 0.16 : 0); } c.put(7, 9, GOLD, 4, 0.4); }
      else for (let k = 0; k < n; k++) {
        const x = 2.5 + rand() * 11; const y = 2.5 + rand() * 11; const R = s.as === 'salt' ? 1.2 + rand() : 1.7 + rand() * 1.5; const a = rand() * 6.28;
        if (s.as === 'shard') { const l = R * 2; limb(c, s.r, x - Math.cos(a) * l * 0.5, y - Math.sin(a) * l * 0.5, R * 0.8, x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, 0.5, 3, { t: 0.1, deep: 1.3 }); continue; }
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
          const p = i * Math.cos(a) + j * Math.sin(a); const q = -i * Math.sin(a) + j * Math.cos(a);
          const d = s.as === 'plate' ? Math.max(Math.abs(p) * 0.7, Math.abs(q) * 1.5) / R : s.as === 'salt' ? Math.max(Math.abs(p), Math.abs(q)) / R : Math.hypot(i, j * 1.1) / R + c.rough(x + i, y + j, 3) * 0.3;
          if (d < 1) c.put(x + i, y + j, s.r, 4 + (1 - d) * 2.2 + (s.as !== 'lump' ? p * 0.3 : 0), 0.06);
          else if (d < 1.42) c.over(x + i, y + j, s.r, 0.2, -0.5);
        }
      }
      const lit = c.lit({ base: 0.5, gain: 0.5, cast: 0.2, seed: row + v });
      // One hard glint each, where the light would find it.
      if (s.as !== 'patch' && s.as !== 'bone') { let best = -1; let bx = 0; let by = 0; for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const q = lit.get(x, y); const l = (q & 255) ? (q >>> 24) + ((q >>> 16) & 255) * 2 + ((q >>> 8) & 255) * 0.5 : -1; if (l > best) { best = l; bx = x; by = y; } } lit.put(bx, by, s.r[s.r.length - 1]!); }
      out.blit(lit, v * T, row * T);
    }
  });
  return out;
}
const sheet = (list: readonly M[], cols: number, seed: number, mine: (i: number) => boolean): Pixmap => {
  const out = new Pixmap(cols * CELL.w, Math.ceil(list.length / cols) * CELL.h);
  list.forEach((m, i) => mine(i) && out.blit(paintMass(m, seed + i), (i % cols) * CELL.w, Math.floor(i / cols) * CELL.h));
  return out;
};
export const paintGrounds = (mine: (i: number) => boolean = () => true): Pixmap => sheet(GROUNDS, GROUND_COLS, 201, mine);
export const paintBlocks = (mine: (i: number) => boolean = () => true): Pixmap => sheet(BLOCKS, BLOCK_COLS, 301, mine);
