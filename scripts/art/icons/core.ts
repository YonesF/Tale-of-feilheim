/**
 * The item icons' painter (T-065, D-050): every item in the catalogue is a 16 × 16 icon painted from a template mask
 * and the ramps of its materials. Conventions (ART_DIRECTION.md): light from the upper right; each part edged in the
 * darkest shade of its own ramp (`selout`), never a black ink line; no anti-aliasing on the outer edge; no dithering
 * at this size; a 1 px clear margin all round, which the outline fills.
 *
 * A mask is 16 rows of 16 characters:
 *   .        clear
 *   0–4      the primary ramp, step 0 (its darkest, for lines inside the shape) to 4 (the highlight)
 *   a–e      the secondary ramp, steps 0–4
 *   A–E      the accent ramp, steps 0–4
 *   *        a white-hot glint (#fffdf4), one or two pixels at most
 * Steps 1–3 carry the form; 4 is for the lit edge only. Rows 0 and 15 and columns 0 and 15 must stay clear.
 *
 * A template has up to three masks, one per grade: basic (tiers 1–4), fine (5–8) and ornate (9–12). A higher grade
 * keeps the silhouette and adds one or two details (a gem, a guard, a rim), so a tier reads as the same object, better.
 * Pure and deterministic: no randomness, no `mix()` at paint time, so the sheet stays one indexed palette.
 */
import { CLEAR, Pixmap, hex, type Color } from '../../lib/pixmap.ts';

/** Five steps, darkest (the outline) to the highlight, hue-shifted: shadows cooler, lights warmer. */
export type Ramp5 = readonly [Color, Color, Color, Color, Color];
const r5 = (...h: [string, string, string, string, string]): Ramp5 => h.map((x) => hex(x)) as unknown as Ramp5;

/** Every colour an icon may use. Materials first (one per tier), then the support ramps parts are made of. */
export const RAMPS = {
  // The twelve material tiers (D-050), in tier order.
  timber: r5('#2a1a12', '#4a2e1c', '#6e4628', '#9a6a3c', '#c4935a'),
  stone: r5('#1d1e26', '#3a3b47', '#5c5d6b', '#8a8a96', '#b9b8c2'),
  bone: r5('#3b3328', '#6e6450', '#a39a80', '#cfc7ab', '#f0ead6'),
  copper: r5('#3a1a12', '#6e3420', '#a65a32', '#d68a4e', '#f4c08a'),
  iron: r5('#1f2228', '#3d434d', '#626b78', '#8d97a3', '#c1c9d1'),
  silver: r5('#2b3040', '#59617a', '#8e98b0', '#c3cbdd', '#f1f4fa'),
  ember: r5('#2c0f0b', '#6b2010', '#b0461a', '#e8893a', '#ffd27a'),
  gilded: r5('#3b2410', '#7a5318', '#b98a2c', '#e4c15a', '#fff1a8'),
  crimson: r5('#2a0610', '#6a1024', '#a51f32', '#e0475c', '#ff9aa6'),
  basalt: r5('#1b1b21', '#24232b', '#3a3843', '#57535f', '#7b7684'),
  obsidian: r5('#160e24', '#1d1430', '#352453', '#5b3f86', '#9a7fd0'),
  gatesteel: r5('#16222a', '#2b4552', '#3f6e7c', '#66a3ad', '#b2e6e6'),
  // Support ramps.
  leather: r5('#2a1b14', '#4d3122', '#74503a', '#9c7350', '#c49c70'),
  soil: r5('#1c120c', '#3a261a', '#5a3d28', '#7d5a3c', '#a07a55'),
  parchment: r5('#3d3528', '#7d705a', '#b8ab8c', '#ddd2b6', '#f5efdf'),
  fire: r5('#3a0e04', '#8c2a08', '#e0631a', '#ffa53a', '#fff0a0'),
  glass: r5('#1a2a33', '#36505e', '#5f8796', '#9fc4cf', '#e4f6fa'),
  soul: r5('#160f24', '#3a2a5a', '#665080', '#9a84c0', '#d8ccf0'),
  red: r5('#2c0c10', '#5e1820', '#8c2a30', '#bb4a48', '#e07e70'),
  blue: r5('#0e1830', '#1f3560', '#33578f', '#5585bf', '#8dbbe6'),
  green: r5('#0e2016', '#1d3f28', '#2f6338', '#4f8c4e', '#86bd78'),
  violet: r5('#1a1028', '#36214f', '#574080', '#8065b0', '#b49ae0'),
  white: r5('#3a3640', '#6e6a74', '#a9a5ad', '#d8d5da', '#fbfafc'),
  ruby: r5('#2a0410', '#6e0c22', '#b81c3a', '#f05a6a', '#ffc2c8'),
  sapphire: r5('#070f2e', '#13286e', '#2350c0', '#5a8cf0', '#c4dcff'),
  emerald: r5('#03200f', '#0b5228', '#1b8a44', '#4ec878', '#c0f5cf'),
  amethyst: r5('#1a0828', '#44186a', '#7a34b0', '#b072e6', '#e8c8ff'),
  topaz: r5('#2e1802', '#7a4a06', '#c98a12', '#f2c44a', '#fff0b0'),
  diamond: r5('#2a3440', '#6a7c90', '#b0c4d8', '#e2eef8', '#ffffff'),
} as const satisfies Record<string, Ramp5>;

export type RampId = keyof typeof RAMPS;
export const RAMP_IDS = Object.keys(RAMPS) as RampId[];
/** The glint: the one colour outside the ramps. */
export const GLINT: Color = hex('#fffdf4');

export type Mask = readonly string[];

/** The ramps an icon is painted with: primary (the material), and optionally a secondary and an accent. */
export interface Slots {
  p: RampId;
  s?: RampId;
  a?: RampId;
}

/** A template: one silhouette in up to three grades (basic, fine, ornate), and the ramps it falls back on. */
export interface Template {
  /** Masks for grade 0, 1 and 2; a missing grade uses the highest one given. */
  readonly masks: readonly [Mask, Mask?, Mask?];
  /** The secondary and accent ramps used when an item names none (for example a timber handle). */
  readonly s?: RampId;
  readonly a?: RampId;
}

export const ICON = 16;

/** Checks a mask's shape and characters; throws naming the problem, so a bad template fails the build. */
export function checkMask(name: string, mask: Mask): void {
  if (mask.length !== ICON) throw new Error(`${name}: ${mask.length} rows, not ${ICON}`);
  mask.forEach((row, y) => {
    if (row.length !== ICON) throw new Error(`${name}: row ${y} is ${row.length} wide, not ${ICON}`);
    if (!/^[.0-4a-eA-E*]+$/.test(row)) throw new Error(`${name}: row ${y} has a character outside . 0-4 a-e A-E *`);
    if ((y === 0 || y === ICON - 1) && row !== '.'.repeat(ICON)) throw new Error(`${name}: row ${y} must stay clear (the outline's margin)`);
    if (row[0] !== '.' || row[ICON - 1] !== '.') throw new Error(`${name}: row ${y} touches the side margin`);
  });
  if (!mask.some((row) => /[^.]/.test(row))) throw new Error(`${name}: empty`);
}

/** Which ramp and step a colour belongs to (for the outline). */
const RAMP_OF = new Map<Color, Ramp5>();
for (const id of RAMP_IDS) for (const c of RAMPS[id]) if (!RAMP_OF.has(c)) RAMP_OF.set(c, RAMPS[id]);

/** Relative luminance (0–255 scale), to pick the darker outline where two parts meet. */
const luma = (c: Color) => 0.2126 * ((c >>> 24) & 255) + 0.7152 * ((c >>> 16) & 255) + 0.0722 * ((c >>> 8) & 255);

/**
 * The coloured outline: every clear pixel 4-adjacent to the icon is filled with the darkest step of a neighbour's
 * ramp, the darkest such where parts meet (ART_DIRECTION: the darker outline wins). The glint takes its
 * neighbours' outline and is never an edge itself.
 */
export function selout(img: Pixmap): void {
  const add: Array<[number, number, Color]> = [];
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (img.get(x, y) !== CLEAR) continue;
      let best: Color | null = null;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const n = img.get(x + dx, y + dy);
        if (n === CLEAR) continue;
        const ramp = RAMP_OF.get(n);
        if (!ramp) continue;
        const edge = ramp[0];
        if (best === null || luma(edge) < luma(best)) best = edge;
      }
      if (best !== null) add.push([x, y, best]);
    }
  for (const [x, y, c] of add) img.put(x, y, c);
}

/** Paints one mask with the given ramps, then its outline. */
export function paintMask(mask: Mask, slots: Required<Pick<Slots, 'p'>> & Slots): Pixmap {
  const img = new Pixmap(ICON, ICON);
  const ramp = (id: RampId | undefined, what: string): Ramp5 => {
    if (!id) throw new Error(`the mask uses a ${what} ramp but none was given`);
    return RAMPS[id];
  };
  for (let y = 0; y < ICON; y++)
    for (let x = 0; x < ICON; x++) {
      const ch = mask[y][x];
      if (ch === '.') continue;
      let c: Color;
      if (ch === '*') c = GLINT;
      else if (ch >= '0' && ch <= '4') c = ramp(slots.p, 'primary')[ch.charCodeAt(0) - 48];
      else if (ch >= 'a' && ch <= 'e') c = ramp(slots.s, 'secondary')[ch.charCodeAt(0) - 97];
      else c = ramp(slots.a, 'accent')[ch.charCodeAt(0) - 65];
      img.put(x, y, c);
    }
  selout(img);
  return img;
}

/** The icon of a template at a grade (0 basic, 1 fine, 2 ornate) with an item's ramps. */
export function iconOf(t: Template, slots: Slots, grade: number): Pixmap {
  const masks = t.masks.filter((m): m is Mask => Boolean(m));
  const mask = masks[Math.max(0, Math.min(masks.length - 1, grade))];
  return paintMask(mask, { p: slots.p, s: slots.s ?? t.s, a: slots.a ?? t.a });
}

/** Every colour an icon may contain (the ramps and the glint), for the sheet's palette check. */
export function iconColours(): Set<Color> {
  const all = new Set<Color>([GLINT]);
  for (const id of RAMP_IDS) for (const c of RAMPS[id]) all.add(c);
  return all;
}
