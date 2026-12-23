/**
 * The Hall of Champions as carved (T-170): one bay, 128 across and joining itself, painted five times in the glass and
 * cloth of the five rings; the wall at each end with the board that keeps the count; and the door. The lettering, the
 * trophies and the locks are set into it in src/game/world/champion-art.ts, which knows where every plate stands.
 */
import { hex, rng, type Pixmap } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, headOf, inside, lancet, mould, ramp, turned, type Ramp } from './carve.ts';
import { doorway } from './houses.ts';
import { banner, chain, frieze, mourner, niche, pier, skull, streaks } from './ornament.ts';
import { piece, type Prop } from './props.ts';
import { CLOTH, EMBERGLASS, GOLD, IRON, WOOD } from './ramps.ts';

const W = 128;
const H = 240;
const FLOOR = 208;
const PLUM = ramp('0a070c 150e16 211623 312131 453040 5c4250 7a5a62 a07a76 cba48e');
/** Glass and cloth of the outer ring, the bone, the tide, the frost and the king's. */
const RINGS: ReadonlyArray<readonly [Ramp, Ramp]> = [
  [ramp('14060c 2a0c14 48141e 6e202a 9a3436 c85846 ec9068 ffd0a0'), CLOTH],
  [ramp('0e0818 1c1032 321c54 4e3080 7450ae a07cd6 ccb0f4 f4e8ff'), ramp('100a1a 20133a 351f58 50307c 7048a0 9468c0 ba94dc')],
  [ramp('051214 0a2428 124044 1c6468 2c9090 58bcb4 9ce4d6 e6fff4'), ramp('071416 0e2a2c 164446 1f6262 2f8480 52a69c 8accc0')],
  [ramp('070e1c 0e1c38 18325c 265088 3c78b4 6ea6d8 aed4f2 f0fcff'), ramp('080e1c 101e3a 1a325c 284c84 3f6cac 6892cc 9cbce4')],
  [ramp('180a06 34140a 5c2610 8a4018 bc6424 e89640 ffc878 fff0c4'), ramp('190b07 351509 58260f 804018 aa6022 cc8638 e8b260')],
];
/** Warm light from the brackets on the piers, wherever the wall wraps. */
const brackets = (x: number, y: number): number => Math.max(0, 1 - Math.hypot(Math.min(x, W - x), (y - 142) * 0.8) / 62);
/** Dark under the vault, and a little by the floor. */
const dusk = (y: number): number => -Math.max(0, 1 - y / 96) * 0.2 - Math.max(0, (y - 226) / 14) * 0.2;

/** A tablet let into the wall, its face dark for lettering. */
function tablet(c: Carving, s: Ramp, x0: number, y0: number, x1: number, y1: number, z: number, edge: Ramp): void {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const e = Math.min(x - x0, x1 - x, y - y0, y1 - y);
      c.put(x, y, e === 1 ? edge : s, e < 3 ? z + [2, 3.4, 2][e] : z - 2, e < 3 ? [0.04, 0.02, -0.12][e] : -0.7);
    }
  for (const x of [x0 + 1, x1 - 1]) for (const y of [y0 + 1, y1 - 1]) egg(c, edge, x, y, 2.4, 2.4, z + 4, 1, 0.1);
}

function floor(c: Carving, s: Ramp): void {
  ashlar(c, s, 0, FLOOR, W, H - FLOOR, { z: 0, high: [8, 10], long: [20, 32], seed: 97, worn: 0.4, wrap: true });
  for (let x = 0; x < W; x++) { c.put(x, FLOOR, s, 5, 0.3); c.put(x, FLOOR + 1, s, 4, 0.08); }
  // The carpet they are walked in on: a lozenge every step.
  for (let y = 211; y <= 226; y++)
    for (let x = 0; x < W; x++) {
      const line = y === 212 || y === 225;
      const d = Math.abs((x % 16) - 8) + Math.abs(y - 218.5) * 1.1;
      const on = Math.abs(d - 5.4) < 0.8 || d < 1.7;
      c.put(x, y, line || on ? GOLD : CLOTH, 3 + (y === 211 || y === 226 ? -1.2 : 0) + c.rough(x * 0.7, y * 0.7, 4) * 0.7, line ? -0.12 : on ? -0.1 : -0.1 + (y === 211 ? 0.14 : 0));
    }
  for (let x = 0; x < W; x++) { c.put(x, 228, s, 3, 0.16); c.put(x, 229, s, 2, -0.16); }
}
function wall(c: Carving, s: Ramp, seed: number): void {
  ashlar(c, s, 0, 0, W, FLOOR, { z: 0, high: [8, 11], long: [14, 24], seed, worn: 0.24, uneven: 0.6, wrap: true });
  for (let y = 0; y < 5; y++) for (let x = 0; x < W; x++) c.put(x, y, s, 4 - y * 0.5, y === 4 ? -0.18 : 0.02);
  frieze(c, s, 0, W, 6, 1, seed + 3);
}

function hallBay(ring: number): Pixmap {
  const [glass, cloth] = RINGS[ring];
  const s = PLUM;
  const c = new Carving(W, H, 301, true);
  const cx = W / 2;
  wall(c, s, 95);
  // The great window: the ring's own glass, brightest behind the number.
  const half = 33, spring = 66, k = 1.18;
  const sd = lancet(cx, spring, half, 186, k);
  const top = Math.floor(spring - headOf(half, k));
  const box = [cx - half, top, cx + half, 186] as const;
  inside(sd, box, (x, y) => {
    const lead = (x + y) % 9 === 0 || (x - y + 900) % 9 === 0;
    const pane = (Math.floor((x + y) / 9) * 37 + Math.floor((x - y + 900) / 9) * 53) % 7;
    const d = Math.hypot(x - cx, (y - 53) * 0.8);
    c.put(x, y, lead ? IRON : glass, lead ? -3 : -4, lead ? -0.12 : 0.2 - d * 0.0062 + (pane - 3) * 0.034);
  });
  for (const x of [cx - 15, cx + 15]) for (let y = top + 8; y < 186; y++) for (let i = -1; i <= 1; i++) if (sd(x + i, y) < 0) c.put(x + i, y, s, 0.6 - Math.abs(i), -0.06);
  mould(c, s, sd, box, [{ from: -1, to: 1, z: -0.6, as: 'cove', t: -0.12 }, { from: 1, to: 3.4, z: 1.4, as: 'roll', t: 0.04 }, { from: 3.4, to: 4.4, z: 0, as: 'flat', t: -0.14 }, { from: 4.4, to: 7.6, z: 2.4, as: 'roll', t: 0.05 }], { stones: 19, cx, cy: spring, base: 188 });
  // The roundel the number hangs in.
  for (let y = 53 - 26; y <= 53 + 26; y++) for (let x = cx - 26; x <= cx + 26; x++) {
    const d = Math.hypot(x - cx, y - 53);
    if (d < 21) c.put(x, y, s, -5, -0.4 + Math.max(0, 1 - d / 21) * 0.06);
    else if (d < 25.4) c.put(x, y, d > 23 ? s : GOLD, 3 + Math.sin(((d - 21) / 4.4) * Math.PI) * 2, d > 23 ? 0.04 : -0.1 + (Math.round((Math.atan2(y - 53, x - cx) / Math.PI) * 24) % 2 ? 0.14 : 0));
  }
  for (const d of [-1, 1]) {
    const x = cx + d * 48;
    // Above, a skull in a niche of its own; below, the ring's colours.
    niche(c, s, x, 63, 5, 48, 0.6, { deep: 5, k: 1.2 });
    skull(c, x - 3, 55, 1, rng(9 + d), 0.08);
    banner(c, x - 6, 93, 12, 44, 2, { r: cloth, torn: 0, seed: 7 + d + ring * 3, device: 'flame' });
  }
  tablet(c, s, cx - 53, 70, cx + 53, 87, 4, GOLD);
  // The steps, and the plate for the name let into them.
  turned(c, s, cx, 188, [[2, 50, 6], [5, 49, 5], [2, 54, 8], [5, 53, 7], [6, 57, 9]], 0, { flat: true, t: 0.05 });
  tablet(c, s, cx - 56, 143, cx + 55, 189, 6, GOLD);
  pier(c, s, 0, 10, FLOOR, 5, { half: 7, seed: 4 });
  floor(c, s);
  streaks(c, 0, W, 24, 140, 9, 33, 0.09);
  return c.lit({ base: 0.46, gain: 0.44, cast: 0.2, grain: 0.1, seed: 31, warm: (x, y) => brackets(x, y) * 0.85, warmth: hex('#d07a34'), add: (x, y) => dusk(y) + brackets(x, y) * 0.12 });
}
/** The end wall as it stands at the left; the right-hand one is this, mirrored. */
function hallEnd(): Pixmap {
  const s = PLUM;
  const c = new Carving(W, H, 303, true);
  wall(c, s, 99);
  // Somebody watches who comes in.
  niche(c, s, 109, 168, 9, 118, 1, { deep: 8, k: 1.2 });
  mourner(c, s, 109, 167, 46, -1);
  for (const x of [23, 89]) { chain(c, x, 18, 76, 4, 0.08); egg(c, IRON, x + 1, 18, 2.6, 2.6, 5, 1, 0.1); }
  for (let y = 74; y <= 120; y++) for (let x = 7; x <= 105; x++) {
    const e = Math.min(x - 7, 105 - x, y - 74, 120 - y);
    c.put(x, y, e < 4 ? (e === 2 ? GOLD : WOOD) : WOOD, e < 4 ? 8 + [0, 1.6, 2.4, 1][e] : 6 - ((y - 74) % 11 === 0 ? 1.4 : 0) + c.rough(x * 0.4, y * 2.6, 4) * 0.7, e < 4 ? 0.08 : -0.3);
  }
  for (const x of [9, 103]) for (const y of [76, 118]) egg(c, GOLD, x, y, 3.2, 3.2, 10, 1.2, 0.08);
  egg(c, EMBERGLASS, 56, 75, 4, 4.6, 10, 1.2, 0.04);
  pier(c, s, 0, 10, FLOOR, 5, { half: 7, seed: 4 });
  floor(c, s);
  streaks(c, 0, W, 24, 200, 9, 35, 0.09);
  return c.lit({ base: 0.46, gain: 0.44, cast: 0.2, grain: 0.1, seed: 33, warm: (x, y) => Math.max(brackets(x, y), 1 - Math.hypot(x - 56, y - 186) / 58) * 0.8, warmth: hex('#d07a34'), add: (x, y) => dusk(y) + brackets(x, y) * 0.1 });
}
export const RELIQUARY: Readonly<Record<string, () => Pixmap>> = { hallend: hallEnd, ...Object.fromEntries(RINGS.map((_, n) => [`hallbay${n}`, () => hallBay(n)])) };

/** The door between the sand and the hall. */
export const hallDoor = (): Prop => ({ name: 'hall.door.0', img: piece(64, 66, 641, (c, cx, b) => {
  const s = PLUM;
  doorway(c, s, cx, b, 17, b - 25, 1);
  for (const d of [-1, 1]) { turned(c, s, cx + d * 25, b - 46, [[2, 4, 2], [40, 2.6, 2], [2, 4, 3], [3, 5, 4]], 2, { t: 0.05 }); turned(c, GOLD, cx + d * 25, b - 55, [[5, 0.7, 1], [2, 2.2, 2], [2, 1.6, 1]], 3, { t: 0.1 }); }
  egg(c, GOLD, cx, b - 53, 4.6, 5.2, 5, 1, -0.02); egg(c, EMBERGLASS, cx, b - 53, 2.4, 3, 8, 1.2, 0.1);
  for (const x of [cx - 9, cx + 9]) for (const y of [b - 23, b - 8]) egg(c, IRON, x, y, 1.6, 1.6, 2, 1, 0.2);
}) });
