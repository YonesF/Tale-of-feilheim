/**
 * The item icons' materials (T-065, D-050; sculpted since T-175, D-144). Every item in the catalogue names a template
 * and the ramps of its materials; the template lays its shapes down with the sculptor (`sculpt.ts`), which lights
 * them. What is here: the ramps, what kind of stuff each ramp is, and what a template is given.
 *
 * Every colour of an icon is a step of a ramp, so a sheet stays one indexed palette. Pure and deterministic.
 */
import { Pixmap, hex, mix, type Color } from '../../lib/pixmap.ts';
import { Icon, type Kind, type M } from './sculpt.ts';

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
  basalt: r5('#141318', '#2c2a35', '#474453', '#6e697c', '#a39db4'),
  obsidian: r5('#140b22', '#2a1b47', '#4a3176', '#7a55b4', '#c0a2f4'),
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


/** Seven steps of each ramp, 0 for outlines and deep cuts to 6 for the lit edge, eased between the five it is made of. */
export const STEPS: Readonly<Record<RampId, readonly Color[]>> = Object.fromEntries(
  RAMP_IDS.map((id) => [id, Array.from({ length: 7 }, (_, i) => {
    const t = (i * 4) / 6, k = Math.min(3, Math.floor(t));
    return mix(RAMPS[id][k], RAMPS[id][k + 1], t - k);
  })]),
) as unknown as Record<RampId, readonly Color[]>;

/** What each ramp is made of, unless a template says otherwise: a red ramp is cloth on a banner and clay in a lump. */
const KIND: Record<RampId, Kind> = {
  timber: 'wood', stone: 'stone', bone: 'bone', copper: 'metal', iron: 'metal', silver: 'metal', ember: 'ember', gilded: 'metal',
  crimson: 'crystal', basalt: 'stone', obsidian: 'obsidian', gatesteel: 'metal', leather: 'leather', soil: 'earth',
  parchment: 'paper', fire: 'fire', glass: 'glass', soul: 'soul', red: 'cloth', blue: 'cloth', green: 'cloth', violet: 'cloth',
  white: 'cloth', ruby: 'gem', sapphire: 'gem', emerald: 'gem', amethyst: 'gem', topaz: 'gem', diamond: 'gem',
};
export const of = (r: RampId, kind: Kind = KIND[r]): M => ({ r, kind });

/** What a template knows of the item it paints. */
export interface Item {
  readonly id: string;
  /** Its material's place among the twelve tiers, 1 to 12; 0 for things outside them. */
  readonly tier: number;
  /** 0 basic, 1 fine, 2 ornate. */
  readonly g: number;
  /** The primary material, and the secondary and accent, or the template's own. */
  readonly p: M;
  readonly s: M;
  readonly a: M;
}
export interface Template {
  readonly paint: (k: Icon, o: Item) => void;
  readonly s?: RampId;
  readonly a?: RampId;
}

/** How many pixels one of the 24 units is: 2 for the large picture, 1 for a slot, ⅔ for what lies about in the world. */
export type Size = 1 | 2 | typeof WORLD;
export const WORLD = 2 / 3;

/** One item's picture, 24 × 24 unless another size is asked for. */
export function paintIcon(t: Template, o: { id: string; tier: number; g: number; p: RampId; s?: RampId; a?: RampId }, S: Size = 1): Pixmap {
  const k = new Icon(S);
  t.paint(k, { id: o.id, tier: o.tier, g: o.g, p: of(o.p), s: of(o.s ?? t.s ?? 'timber'), a: of(o.a ?? t.a ?? 'topaz') });
  return k.finish();
}

/** Every colour an icon may contain (the ramps' steps and the glint), for the sheet's palette check. */
export function iconColours(): Set<Color> {
  const all = new Set<Color>([GLINT]);
  for (const id of RAMP_IDS) for (const c of STEPS[id]) all.add(c);
  return all;
}
