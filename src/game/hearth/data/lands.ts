/**
 * The eight lands of the Hearthwild and the six strata under them (T-176): how they lie, what grows, what the rock
 * holds and how hard they are. The generator (gen/land.ts) reads nothing else.
 */
export interface Growth { readonly k: string; /** Chance a column (surface) or a floor cell (below). */ readonly p: number }
export interface Land {
  readonly n: number;
  readonly id: string;
  readonly name: string;
  readonly says: string;
  /** 1 easy to 5 hard; decides foes, loot and how far from home it may lie. */
  readonly danger: number;
  /** Height of its hills in tiles, their width in columns, and how broken they are. */
  readonly amp: number;
  readonly span: number;
  readonly rough: number;
  /** Steps the ground takes: 0 flows, 4 lies in terraces. */
  readonly step: number;
  readonly ponds: number;
  readonly trees: readonly Growth[];
  readonly plants: readonly Growth[];
  /** What ruins are built of here. */
  readonly made: string;
}
const L = (n: number, id: string, name: string, says: string, danger: number, shape: readonly [number, number, number, number, number], trees: readonly Growth[], plants: readonly Growth[], made: string): Land =>
  Object.freeze({ n, id, name, says, danger, amp: shape[0], span: shape[1], rough: shape[2], step: shape[3], ponds: shape[4], trees: Object.freeze(trees), plants: Object.freeze(plants), made });
const g = (k: string, p: number): Growth => Object.freeze({ k, p });

export const LANDS: readonly Land[] = Object.freeze([
  L(1, 'mead', 'The Hearthmead', 'Long grass, and no wind yet.', 1, [6, 62, 0.35, 0, 2], [g('tree-oak', 0.1), g('tree-birch', 0.07)],
    [g('flax', 0.05), g('emberwheat-wild', 0.045), g('bush-honeyberry', 0.03), g('roundroot-wild', 0.035), g('stone-heap', 0.035), g('fallen-log', 0.018), g('weld', 0.012), g('palecap', 0.02)], 'timber'),
  L(2, 'rust', 'The Rustwood', 'Every autumn it ever had, at once.', 1, [9, 54, 0.6, 0, 1], [g('tree-rust', 0.2), g('tree-birch', 0.04)],
    [g('madder', 0.03), g('bloodcap', 0.05), g('bush-honeyberry', 0.02), g('fallen-log', 0.04), g('stone-heap', 0.02), g('sunsquash-wild', 0.014), g('flax', 0.015)], 'stone'),
  L(3, 'frost', 'The Palefell', 'The snow has never been walked on.', 3, [22, 58, 0.9, 0, 1], [g('tree-pine', 0.13)],
    [g('snowbell', 0.04), g('stone-heap', 0.04), g('bone-heap', 0.015), g('woad', 0.014)], 'stone'),
  L(4, 'mire', 'The Sunken Fen', 'The water stands where the village stood.', 2, [4, 38, 0.8, 0, 9], [g('tree-fen', 0.11)],
    [g('reeds', 0.13), g('gloomcap', 0.03), g('glowmoss', 0.04), g('bloodcap', 0.03), g('fallen-log', 0.03), g('cave-moss', 0.04)], 'timber'),
  L(5, 'ribs', 'The Ribfields', 'Something very large lay down here, and was forgotten.', 4, [10, 70, 0.4, 0, 0], [g('tree-rib', 0.06)],
    [g('bone-heap', 0.07), g('nightrose-wild', 0.022), g('palecap', 0.03), g('stone-heap', 0.02)], 'bone'),
  L(6, 'glass', 'The Glasswaste', 'A desert that was looked at too brightly.', 4, [13, 66, 0.4, 4, 0], [g('tree-glass', 0.055)],
    [g('crystal-cluster', 0.05), g('stone-heap', 0.02), g('bone-heap', 0.014)], 'copper'),
  L(7, 'petal', 'The Petal Orchard', 'Still in blossom. It did not hear that everyone left.', 2, [8, 60, 0.4, 0, 3], [g('tree-petal', 0.17)],
    [g('flax', 0.03), g('nightrose-wild', 0.01), g('bush-honeyberry', 0.04), g('woad', 0.025), g('weld', 0.025), g('emberwheat-wild', 0.02)], 'timber'),
  L(8, 'cinder', 'The Cinderheath', 'It burned so long ago that only the heat remembers.', 5, [16, 40, 1.2, 0, 0], [g('tree-char', 0.1)],
    [g('ember-vent', 0.035), g('firecap', 0.05), g('cindercorn-wild', 0.05), g('stone-heap', 0.03)], 'basalt'),
]);

export interface OreSeam { readonly tile: string; /** Seams for every thousand cells of rock. */ readonly per: number; readonly size: number }
export interface Stratum {
  readonly n: number;
  readonly id: string;
  readonly name: string;
  readonly says: string;
  readonly danger: number;
  readonly top: number;
  /** Caves: how open (0–1), how flat, and the size of the great ones. */
  readonly open: number;
  readonly flat: number;
  readonly hall: number;
  readonly pools: number;
  readonly ores: readonly OreSeam[];
  readonly plants: readonly Growth[];
  readonly made: string;
  readonly keeper: string;
}
const s = (tile: string, per: number, size: number): OreSeam => Object.freeze({ tile, per, size });
const S = (n: number, id: string, name: string, says: string, danger: number, top: number, caves: readonly [number, number, number, number], ores: readonly OreSeam[], plants: readonly Growth[], made: string, keeper: string): Stratum =>
  Object.freeze({ n, id, name, says, danger, top, open: caves[0], flat: caves[1], hall: caves[2], pools: caves[3], ores: Object.freeze(ores), plants: Object.freeze(plants), made, keeper });

export const STRATA: readonly Stratum[] = Object.freeze([
  S(9, 'rootway', 'The Rootways', 'The trees go on for longer down here than they do above.', 1, 124, [0.42, 1.5, 0.3, 2],
    [s('ore-coal', 1.5, 13), s('ore-copper', 1.7, 11), s('clay', 0.9, 16), s('ore-bone', 0.4, 7), s('ore-salt', 0.35, 8), s('sand', 0.4, 18)],
    [g('palecap', 0.05), g('glowmoss', 0.05), g('cave-moss', 0.07), g('bloodcap', 0.025), g('stone-heap', 0.02), g('urn', 0.008)], 'timber', 'rootmother'),
  S(10, 'cistern', 'The Drowned Cisterns', 'They built these to keep the rain. The rain kept them.', 2, 175, [0.45, 2.1, 0.5, 13],
    [s('ore-coal', 1, 12), s('ore-iron', 1.7, 10), s('ore-copper', 0.6, 10), s('ore-salt', 0.8, 11), s('ore-gem', 0.24, 3), s('clay', 0.4, 14)],
    [g('reeds', 0.06), g('cave-moss', 0.08), g('glowmoss', 0.045), g('gloomcap', 0.03), g('stone-heap', 0.02), g('urn', 0.012)], 'stone', 'drowned'),
  S(11, 'lantern', 'The Lantern Hollows', 'Nobody lit these. Nobody has put them out.', 3, 225, [0.5, 1.3, 0.75, 3],
    [s('ore-silver', 1.7, 9), s('ore-iron', 0.7, 9), s('ore-coal', 0.7, 11), s('ore-gem', 0.55, 3), s('ore-crimson', 0.2, 4)],
    [g('tree-cap', 0.05), g('glowmoss', 0.09), g('gloomcap', 0.06), g('moonbean-wild', 0.045), g('glowgourd-wild', 0.018), g('crystal-cluster', 0.03), g('urn', 0.01)], 'silver', 'lampeye'),
  S(12, 'kiln', 'The Kiln Deeps', 'The fire here was never told that it was over.', 4, 280, [0.46, 1.6, 0.6, 0],
    [s('ore-ember', 1.6, 9), s('ore-gilded', 0.9, 7), s('ore-brimstone', 1.1, 12), s('ore-crimson', 0.45, 6), s('ore-gem', 0.35, 3), s('ore-coal', 0.8, 14)],
    [g('ember-vent', 0.05), g('firecap', 0.06), g('cindercorn-wild', 0.03), g('crystal-cluster', 0.016), g('bone-heap', 0.02), g('urn', 0.012)], 'basalt', 'stoker'),
  S(13, 'quarter', 'The Sunken Quarter', 'A whole street of the city, still going about its business.', 5, 330, [0.4, 2.6, 0.45, 2],
    [s('ore-gatesteel', 1.5, 7), s('ore-gilded', 0.8, 8), s('ore-ember', 0.6, 8), s('ore-gem', 0.4, 3), s('ore-iron', 0.6, 12)],
    [g('gloomcap', 0.03), g('cave-moss', 0.03), g('bone-heap', 0.03), g('urn', 0.03), g('glowmoss', 0.02)], 'iron', 'warden'),
  S(14, 'quiet', 'The Quiet', '…', 6, 380, [0.52, 1.2, 0.8, 0],
    [s('ore-obsidian', 2.2, 8), s('ore-crimson', 0.7, 7), s('ore-gatesteel', 0.5, 7), s('ore-star', 0.25, 4), s('ore-gem', 0.5, 4)],
    [g('nightrose-wild', 0.03), g('bone-heap', 0.02), g('crystal-cluster', 0.03)], 'obsidian', 'nameless'),
]);
export const SIZE = Object.freeze({ cols: 1600, rows: 420, surface: 104, bottom: 414 });
export const landById = (id: string): Land => LANDS.find((l) => l.id === id)!;
export const landN = (n: number): Land => LANDS[n - 1] ?? LANDS[0]!;
export const stratumAt = (r: number): Stratum | null => {
  for (let i = STRATA.length - 1; i >= 0; i--) if (r >= STRATA[i]!.top) return STRATA[i]!;
  return null;
};
/** The name and danger of a place: a stratum once well below ground, a land otherwise. */
export function placeAt(land: number, surface: number, r: number): { id: string; name: string; says: string; danger: number; deep: boolean; n: number; made: string } {
  const st = r > surface + 10 ? stratumAt(r) : null;
  const d = st ?? landN(land);
  return { id: d.id, name: d.name, says: d.says, danger: d.danger, deep: !!st, n: d.n, made: d.made };
}
