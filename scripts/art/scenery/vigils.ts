/**
 * The arcades the four vigils are kept under (T-170): one bay each, 256 across and joining itself, open to the night
 * between its piers. Dark on purpose, for a keeper's warning must be the brightest thing in sight.
 */
import { rng, type Pixmap } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, headOf, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { angel, banner, boneWall, chain, frieze, knight, moss, pier, skull, streaks, tomb } from './ornament.ts';
import { CLOTH, EMBERGLASS, IRON } from './ramps.ts';

const W = 256;
const H = 240;
const FOOT = 196;
const STONES: Readonly<Record<string, Ramp>> = {
  charnel: ramp('0c0709 170d0f 251516 382020 50302c 6e453c 90604f b98a72'),
  soundings: ramp('060d12 0a171d 11252c 1b373d 294e52 3d6a6a 5a8a86 8ab4ac'),
  orbits: ramp('0a0817 130f26 1f1839 302652 463a70 625492 8878b8 b8aade'),
  eclipse: ramp('0d0809 190f0e 291a14 3d281c 574028 775a38 9e7d50 cdac78'),
};
const BRASS = ramp('1e110c 3c2315 653c1e 91602c bb8a40 deb562 f6dc96 fff8d4');

function arcade(id: string): Pixmap {
  const s = STONES[id];
  const c = new Carving(W, H, 401 + id.length * 7, true);
  const cx = W / 2;
  const [half, spring, k] = { charnel: [106, 118, 1], soundings: [108, 104, 1.02], orbits: [104, 112, 1.16], eclipse: [104, 108, 1.1] }[id] as [number, number, number];
  const sd = lancet(cx, spring, half, H, k);
  const top = spring - headOf(half, k);
  const r = rng(id.length * 991 + 5);
  ashlar(c, s, 0, 0, W, FOOT, { z: 0, high: [9, 13], long: [16, 30], seed: 103 + id.length, worn: 0.5, uneven: 0.8, wrap: true, when: (x, y) => sd(x, y) > 0 });
  mould(c, s, sd, [cx - half, top, cx + half, FOOT], [{ from: -4, to: -1, z: -2, as: 'roll', t: -0.12 }, { from: -1, to: 2, z: -0.4, as: 'cove', t: -0.12 }, { from: 2, to: 8, z: 2, as: 'flat', t: 0.02 }, { from: 8, to: 10.5, z: 3, as: 'roll', t: 0.05 }], { stones: 27, cx, cy: spring, base: spring + 4 });
  frieze(c, s, 0, W, 6, 1, 41 + id.length);
  // An arch too high for the picture goes out of its top; and below its springing it stands on a pier alone.
  for (let y = 0; y < 14; y++) for (let x = 0; x < W; x++) if (sd(x, y) < -4) c.hole(x, y);
  for (let y = spring + 4; y < H; y++) for (let x = 14; x < W - 14; x++) c.hole(x, y);
  pier(c, s, 0, Math.round(spring) - 8, FOOT, 4, { half: 12, seed: id.length });
  for (let y = FOOT; y < H; y++) for (let x = -14; x <= 14; x++) c.put(x, y, s, 2, -0.3);
  if (id === 'charnel') {
    // Its dead are its masonry: skulls up the pier, and the thurible still swinging over nobody.
    for (const y of [20, 40]) for (const d of [-1, 1]) skull(c, (d * 16 + W) % W - 3, y, 4, r, 0.04);
    for (const y of [122, 136, 150, 164]) skull(c, W - 4 + (y % 3), y, 10, r, 0.02);
    for (const [x, w] of [[16, 28], [W - 46, 30]] as const) boneWall(c, x, FOOT - 24, w, 24, 0, 7 + x, undefined, -0.02);
    for (const d of [-1, 0, 1]) chain(c, cx + d * 7, Math.ceil(top) + 2, 52, 2, 0.1);
    turned(c, BRASS, cx, 50, [[2, 9, 3], [3, 7, 2], [6, 9.4, 3], [3, 6, 2], [2, 2, 1]], 3, { t: 0 });
    for (let x = -6; x <= 6; x += 3) c.put(cx + x, 57, EMBERGLASS, 7, 0.3);
  } else if (id === 'soundings') {
    // A bell with no rope, hung where the tide cannot ring it.
    limb(c, IRON, cx, 2, 1.6, cx, 24, 1.4, 2, { t: 0.1 });
    for (let j = 0; j < 36; j++) { const v = j / 36; const w = (v < 0.2 ? 5 + v * 34 : 11.8 + ((v - 0.2) / 0.8) ** 3.2 * 9); for (let i = -Math.floor(w); i <= w; i++) { const u = i / (w + 0.4); const band = [0.26, 0.32, 0.78].some((q) => Math.abs(v - q) < 0.02); c.put(cx + i, 22 + j, BRASS, 2 + Math.sqrt(1 - u * u) * 8 + (band ? 1 : 0), (band ? -0.02 : -0.2) + (Math.abs(u + 0.42) < 0.1 ? 0.12 : 0)); } }
    for (let j = 0, q = 6; j < 15; j++) { q += (j * 7) % 3 - 1; c.put(cx + q, 57 - j, IRON, 4, -0.4); }
    egg(c, BRASS, cx, 60, 3, 3.4, 4, 1, -0.06);
    moss(c, 0, W, 90, H, 0.5); moss(c, 0, W, 0, 40, 0.18);
  } else if (id === 'orbits') {
    // The keystone is a clock of the heavens; its hand has stopped.
    for (const [R, t] of [[25, 3], [15, 1.4]] as const) for (let a = 0; a < 900; a++) { const q = (a / 900) * Math.PI * 2; for (let i = 0; i < t; i++) c.put(Math.round(cx + Math.cos(q) * (R - i)), Math.round(44 + Math.sin(q) * (R - i)), BRASS, 5 + (i === 1 ? 1 : 0), (a % 75 < 6 ? 0.2 : -0.06)); }
    for (let k2 = 0; k2 < 8; k2++) { const q = (k2 / 8) * Math.PI * 2 + 0.2; limb(c, BRASS, cx + Math.cos(q) * 6, 44 + Math.sin(q) * 6, 1.1, cx + Math.cos(q) * 23, 44 + Math.sin(q) * 23, 0.7, 4, { t: -0.06 }); }
    egg(c, BRASS, cx, 44, 6, 6, 5, 1, 0.02); limb(c, IRON, cx, 2, 1.6, cx, 20, 1.4, 2, { t: 0.1 });
    for (const d of [-1, 1]) { const x = (d * 30 + W) % W; angel(c, s, x, spring - 26, 40, 3, {}); turned(c, s, x, spring - 26, [[3, 12, 5], [3, 8, 4], [4, 4, 3]], 1, { flat: true, t: 0.04 }); }
  } else {
    // The king's own guard on either side, and his colours, burnt through.
    for (const d of [-1, 1]) {
      const x = (d * 30 + W) % W;
      knight(c, s, x, spring - 28, 44, 3, { seed: 3 + d });
      turned(c, s, x, spring - 28, [[3, 12, 5], [3, 8, 4], [4, 4, 3]], 1, { flat: true, t: 0.04 });
    }
    banner(c, W - 7, spring + 12, 14, 56, 12, { r: CLOTH, torn: 0.9, seed: 5, device: 'eye', t: -0.06 });
    tomb(c, s, 34, FOOT, 26, 1, { seed: 5 });
  }
  if (id === 'charnel' || id === 'eclipse') for (const x of [70, W - 74]) { chain(c, x, spring - Math.round(Math.sqrt(Math.max(0, half * half - (x - cx) ** 2)) * k) + 2 < 0 ? 0 : spring - Math.round(Math.sqrt(Math.max(0, half * half - (x - cx) ** 2)) * k) + 2, spring - 14, 1, 0.02); }
  streaks(c, 0, W, 16, FOOT, 20, 43, 0.12);
  for (let y = FOOT + 3; y < H; y++) for (let x = 15; x < W - 14; x++) c.hole(x, y);
  return c.lit({ base: 0.36, gain: 0.4, cast: 0.2, grain: 0.1, seed: 17, add: (_x, y) => -Math.max(0, 1 - y / 70) * 0.12 - Math.max(0, (y - 170) / 40) * 0.08 });
}
export const ARCADES: Readonly<Record<string, () => Pixmap>> = Object.fromEntries(Object.keys(STONES).map((id) => [`arcade.${id}`, () => arcade(id)]));
