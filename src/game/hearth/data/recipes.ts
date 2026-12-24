/**
 * What can be made of what, and where (T-176). A recipe shows itself once you have held everything it asks for; a few
 * wait for a plan, a person or a larger Hearth besides. `tests/hearth-data.test.ts` walks the whole graph: everything
 * asked for can be got, everything can be reached from bare hands, and nothing can be made at a profit in a circle.
 */
import { ITEMS, itemOf, settleWorth } from './items.ts';
import { MATERIALS, MATERIAL_IDS } from './materials.ts';
import type { StationId } from './objects.ts';

export interface Recipe {
  readonly out: string;
  readonly n: number;
  readonly at: StationId;
  readonly needs: ReadonlyArray<readonly [string, number]>;
  /** `plan:<item>`, `hearth:<level>` or `who:<person>:<step>`. */
  readonly learn?: string;
}
const list: Recipe[] = [];
const seen = new Set<string>();
function r(out: string, n: number, at: StationId, needs: ReadonlyArray<readonly [string, number]>, learn?: string): void {
  itemOf(out);
  for (const [id, k] of needs) { itemOf(id); if (k < 1) throw new Error(`${out} asks for ${k} ${id}`); }
  const key = `${out}@${at}:${needs.map((q) => q[0]).join()}`;
  if (seen.has(key)) throw new Error(`Recipe ${key} twice`);
  seen.add(key);
  // The same stuff asked for twice is one line on the card.
  const sum = new Map<string, number>();
  for (const [id, k] of needs) sum.set(id, (sum.get(id) ?? 0) + k);
  list.push(Object.freeze({ out, n, at, needs: Object.freeze([...sum].map((q) => Object.freeze(q))), ...(learn ? { learn } : {}) }));
}

// ── Bare hands, and the first bench ─────────────────────────────────────────
r('plank', 4, 'hand', [['wood', 1]]);
r('timber-torch', 4, 'hand', [['wood', 1], ['resin', 1]]);
r('timber-torch', 5, 'hand', [['wood', 1], ['coal', 1]]);
r('workbench', 1, 'hand', [['wood', 10]]);
r('timber-pick', 1, 'hand', [['wood', 8]]);
r('timber-axe', 1, 'hand', [['wood', 7]]);
r('rubble', 1, 'hand', [['stone', 1]]);
r('hearth', 1, 'hand', [['stone', 10], ['wood', 10]]);
r('cookfire', 1, 'hand', [['stone', 6], ['wood', 6]]);
// Whole buildings: a little dearer than their parts, and everything in one go.
r('cottage', 1, 'workbench', [['wood', 24]]);
r('market', 1, 'workbench', [['wood', 24]]);

// ── Metal ───────────────────────────────────────────────────────────────────
const smelt = (id: string, fuel: ReadonlyArray<readonly [string, number]>) => r(`${id}-bar`, 1, 'furnace', [[`${id}-raw`, 2], ...fuel]);
smelt('copper', [['wood', 1]]);
smelt('iron', [['coal', 1]]);
smelt('silver', [['coal', 1]]);
smelt('ember', [['coal', 2]]);
smelt('gilded', [['coal', 2]]);
r('gatesteel-bar', 1, 'deepforge', [['gatesteel-raw', 2], ['emberdust', 1]]);
r('star-bar', 1, 'deepforge', [['star-raw', 2], ['emberdust', 2]]);

// ── The families of the twelve materials ────────────────────────────────────
for (const id of MATERIAL_IDS) {
  const q = MATERIALS[id];
  const u = q.unit;
  const at: StationId = q.at;
  const forge: StationId = at === 'hand' ? 'workbench' : at;
  const haft = q.tier >= 9 ? 'gilded-bar' : 'wood';
  const h = q.tier >= 9 ? 1 : 3;
  const build: StationId = 'workbench';
  const isBar = u.endsWith('-bar');
  if (id === 'timber') r('timber-block', 4, build, [['wood', 2]]);
  else if (id === 'stone') { r('stone-block', 4, build, [['stone', 4]]); r('stone-brick', 4, build, [['stone', 4], ['clay', 1]]); r('stone-platform', 4, build, [['stone', 2]]); }
  else {
    // A little metal goes a long way: it faces the block, and stone fills it.
    r(`${id}-block`, isBar || q.tier >= 9 ? 12 : 4, build, isBar || q.tier >= 9 ? [[u, 1], ['stone', 6]] : [[u, 3]]);
    r(`${id}-brick`, isBar || q.tier >= 9 ? 12 : 4, build, isBar || q.tier >= 9 ? [[u, 1], ['stone', 6], ['clay', 1]] : [[u, 3], ['clay', 1]]);
    r(`${id}-platform`, isBar || q.tier >= 9 ? 12 : 4, build, isBar || q.tier >= 9 ? [[u, 1], ['wood', 3]] : [[u, 2]]);
  }
  r(`${id}-wall`, 8, build, isBar || q.tier >= 9 ? [[u, 1], ['stone', 2]] : [[u, 2]]);
  r(`${id}-ladder`, isBar || q.tier >= 9 ? 12 : 4, build, isBar || q.tier >= 9 ? [[u, 1], ['wood', 2]] : [[u, 2]]);
  r(`${id}-door`, 1, build, [[u, 4], ...(id === 'timber' ? [] : [['nails', 2] as const])]);
  r(`${id}-pillar`, 2, build, [[u, 2]]);
  r(`${id}-chair`, 1, build, [[u, 3], ...(q.tier > 4 ? [['linen', 1] as const] : [])]);
  r(`${id}-table`, 1, build, [[u, 5]]);
  r(`${id}-bed`, 1, build, [[u, 5], [q.tier >= 8 ? 'royal-velvet' : id === 'timber' ? 'flax' : 'linen', id === 'timber' ? 6 : 2]]);
  r(`${id}-chest`, 1, build, [[u, 6], ...(id === 'timber' ? [] : [['nails', 4] as const])]);
  r(`${id}-bookcase`, 1, build, [[u, 5], ['parchment-bark', 4]]);
  if (id !== 'timber') r(`${id}-torch`, 6, build, [[u, 1], ['wood', 1], ['resin', 1]]);
  r(`${id}-lantern`, 1, build, [[u, 2], ['glass', 1], [id === 'timber' ? 'resin' : 'coal', 1]]);
  r(`${id}-candle`, 2, build, [[u, 1], ['tallow', 1]]);
  r(`${id}-chandelier`, 1, build, [[u, 4], ['tallow', 4], ['chain', 1]]);
  if (id !== 'timber') {
    r(`${id}-pick`, 1, forge, [[u, id === 'copper' ? 5 : 8], [haft, h]]);
    r(`${id}-axe`, 1, forge, [[u, 7], [haft, h]]);
  }
  r(`${id}-sword`, 1, forge, [[u, 7], [haft, 1]]);
  r(`${id}-spear`, 1, forge, [[u, 5], [haft, h + 1]]);
  r(`${id}-warhammer`, 1, forge, [[u, 11], [haft, h]]);
  r(`${id}-bow`, 1, forge, [[u, 5], ['cave-silk', 2]]);
  r(`${id}-arrows`, 25, forge, [[u, 1], ['wood', 1], ['crow-feather', 1]]);
  r(`${id}-shield`, 1, forge, [[u, 8], [q.tier >= 5 ? 'tanned-leather' : 'moor-hide', 2]]);
  if (id !== 'timber') {
    const lining = q.tier >= 9 ? 'pale-hide' : q.tier >= 5 ? 'tanned-leather' : 'moor-hide';
    r(`${id}-helm`, 1, forge, [[u, 9], [lining, 1]]);
    r(`${id}-cuirass`, 1, forge, [[u, 16], [lining, 3]]);
    r(`${id}-greaves`, 1, forge, [[u, 12], [lining, 2]]);
  }
}

// ── Stations ────────────────────────────────────────────────────────────────
r('furnace', 1, 'workbench', [['stone', 14], ['wood', 4]]);
r('kiln', 1, 'workbench', [['clay', 12], ['stone', 10]]);
r('anvil', 1, 'workbench', [['copper-bar', 4], ['stone', 6]]);
r('loom', 1, 'workbench', [['wood', 14], ['rope', 2]]);
r('alembic', 1, 'workbench', [['copper-bar', 4], ['glass', 4], ['stone', 4]]);
r('jeweller', 1, 'anvil', [['iron-bar', 6], ['stone', 8], ['crystal-dust', 4]]);
r('tinker', 1, 'anvil', [['iron-bar', 6], ['copper-bar', 6], ['wood', 10]]);
r('scriptorium', 1, 'workbench', [['wood', 12], ['parchment-bark', 6], ['soot-dye', 1]]);
r('deepforge', 1, 'anvil', [['basalt-raw', 24], ['ember-bar', 8], ['kiln-heart', 1]]);
r('deepforge', 1, 'tinker', [['basalt-raw', 40], ['ember-bar', 16], ['ember-core', 2]]);

// ── Small parts ─────────────────────────────────────────────────────────────
r('nails', 12, 'anvil', [['iron-bar', 1]]);
r('nails', 8, 'furnace', [['copper-bar', 1]]);
r('chain', 3, 'anvil', [['iron-bar', 1]]);
r('chain', 2, 'furnace', [['copper-bar', 1]]);
r('gear', 2, 'anvil', [['iron-bar', 1]]);
r('spring', 2, 'tinker', [['silver-bar', 1]]);
r('lens', 1, 'jeweller', [['glass', 2], ['crystal-dust', 1]]);
r('brass-line', 12, 'tinker', [['copper-bar', 1]]);
r('ember-core', 1, 'tinker', [['ember-bar', 2], ['gear', 2], ['emberdust', 4]]);
r('glass', 2, 'kiln', [['sand', 3]]);
r('rope', 2, 'hand', [['reed', 4]]);
r('rope', 2, 'loom', [['flax', 3]]);
r('linen', 1, 'loom', [['flax', 3]]);
r('royal-velvet', 1, 'loom', [['cave-silk', 4], ['madder-dye', 1]], 'plan:weavers-pattern');
r('tanned-leather', 1, 'workbench', [['moor-hide', 1], ['salt', 1]]);
r('bonemeal', 3, 'workbench', [['bone', 1]]);
r('flour', 1, 'workbench', [['emberwheat', 2]]);
r('soot-dye', 1, 'hand', [['coal', 1]]);
r('chalk-dye', 1, 'workbench', [['bonemeal', 3]]);
r('lichen-dye', 1, 'alembic', [['cave-moss', 4]]);
r('gloom-dye', 1, 'alembic', [['gloomcap', 2]]);
r('blank-plan', 1, 'scriptorium', [['parchment-bark', 2], ['woad-dye', 1]]);
for (const g of ['ruby', 'sapphire', 'emerald', 'amethyst', 'topaz', 'diamond', 'moonpearl']) r(`cut-${g}`, 1, 'jeweller', [[`rough-${g}`, 1], ['sand', 2]]);
r('heartglass', 1, 'jeweller', [['crimson-raw', 6], ['cut-ruby', 1], ['radiant-ichor', 2]]);
r('heartglass', 1, 'alembic', [['cut-ruby', 3], ['bloodcap', 10], ['memory-splinter', 2]]);

// ── Building stuff ──────────────────────────────────────────────────────────
r('thatch-roof', 8, 'workbench', [['reed', 4], ['wood', 1]]);
r('clay-roof', 8, 'kiln', [['clay', 4]]);
r('slate-roof', 8, 'workbench', [['stone', 6]]);
r('copper-roof', 12, 'workbench', [['copper-bar', 1], ['wood', 2]]);
r('glass-roof', 6, 'kiln', [['sand', 6], ['iron-bar', 1]]);
r('glass-block', 6, 'kiln', [['sand', 6]]);
r('plaster-block', 8, 'workbench', [['clay', 2], ['sand', 2], ['reed', 1]]);
r('cobble-block', 6, 'hand', [['stone', 5]]);
r('hedge-block', 6, 'workbench', [['sapling', 1], ['soil', 2]]);
r('lamp-block', 4, 'kiln', [['glowmoss', 2], ['glass', 2], ['stone', 2]]);
r('star-block', 12, 'deepforge', [['star-bar', 1], ['stone', 6]]);
r('path-block', 6, 'workbench', [['stone', 4], ['sand', 1]]);
r('plaster-wall', 8, 'workbench', [['clay', 1], ['wood', 1]]);
r('cobble-wall', 8, 'hand', [['stone', 3]]);
r('window-wall', 4, 'kiln', [['glass', 1], ['wood', 1]]);
r('glass-wall', 6, 'kiln', [['glass', 2]]);
r('lattice-wall', 8, 'workbench', [['wood', 1], ['reed', 1]]);
r('shelf-wall', 6, 'workbench', [['wood', 3], ['parchment-bark', 3]]);
for (const [c, dye] of [['red', 'madder-dye'], ['blue', 'woad-dye'], ['green', 'lichen-dye'], ['violet', 'gloom-dye']] as const) {
  r(`${c}-wall`, 10, 'loom', [['parchment-bark', 2], [dye, 1]], 'plan:weavers-pattern');
  r(`${c}-rug`, 1, 'loom', [['flax', 6], [dye, 1]]);
}
r('red-curtain', 1, 'loom', [['linen', 2], ['madder-dye', 1]]);
r('blue-curtain', 1, 'loom', [['linen', 2], ['woad-dye', 1]]);
for (const [id, dye] of [['red-banner', 'madder-dye'], ['blue-banner', 'woad-dye'], ['green-banner', 'lichen-dye'], ['violet-banner', 'gloom-dye'], ['white-banner', 'chalk-dye'], ['banner-of-the-order', 'soot-dye'], ['sunburst-banner', 'weld-dye']] as const) r(id, 1, 'loom', [['linen', 1], [dye, 1], ['wood', 1]]);
r('tapestry', 1, 'loom', [['royal-velvet', 1], ['linen', 4], ['weld-dye', 2], ['woad-dye', 2]], 'plan:weavers-pattern');

// ── The Hearth's own, and the stall ─────────────────────────────────────────
r('waylight', 1, 'workbench', [['stone', 12], ['copper-bar', 4], ['kindled-ember', 1]]);
r('kindled-ember', 2, 'cookfire', [['coal', 2], ['resin', 2]]);
r('kindled-ember', 3, 'furnace', [['coal', 2], ['emberdust', 1]]);
r('well-winch', 1, 'workbench', [['wood', 24], ['rope', 6], ['iron-bar', 4]]);
r('gate', 1, 'deepforge', [['gatesteel-bar', 10], ['cut-moonpearl', 1], ['memory-splinter', 4]]);
r('counter', 1, 'workbench', [['wood', 14], ['timber-torch', 1]]);
r('shelf-plain', 1, 'workbench', [['wood', 8]]);
r('shelf-iron', 1, 'anvil', [['iron-bar', 5], ['glass', 1]]);
r('shelf-gold', 1, 'anvil', [['gilded-bar', 4], ['glass', 4], ['royal-velvet', 1]]);
r('plinth', 1, 'workbench', [['stone', 8], ['cave-moss', 2]]);
r('shop-sign', 1, 'workbench', [['wood', 4], ['weld-dye', 1], ['chain', 1]]);
r('till', 1, 'anvil', [['iron-bar', 6], ['nails', 4]]);
r('keepsake-table', 1, 'workbench', [['wood', 8], ['linen', 1], ['tallow', 2]]);
r('soul-lure', 1, 'tinker', [['silver-bar', 8], ['gear', 4], ['memory-splinter', 3]]);

// ── Storage ─────────────────────────────────────────────────────────────────
r('crate', 1, 'workbench', [['wood', 5]]);
r('barrel', 1, 'workbench', [['wood', 6], ['resin', 1]]);
r('icebox', 1, 'workbench', [['wood', 6], ['snowbell', 2], ['copper-bar', 2]]);
r('arms-rack', 1, 'workbench', [['wood', 6], ['nails', 2]]);
r('hopper-chest', 1, 'tinker', [['iron-bar', 2], ['copper-bar', 2], ['gear', 1]]);

// ── Comfort ─────────────────────────────────────────────────────────────────
r('fireplace', 1, 'workbench', [['stone', 40], ['clay', 10], ['iron-bar', 2]], 'plan:founders-plans');
r('wardrobe', 1, 'workbench', [['wood', 14], ['nails', 4]]);
r('dresser', 1, 'workbench', [['wood', 12], ['clay', 4], ['nails', 4]]);
r('tall-clock', 1, 'tinker', [['wood', 10], ['gear', 3], ['spring', 1], ['glass', 1]]);
r('mirror', 1, 'jeweller', [['glass', 3], ['silver-bar', 1], ['wood', 2]]);
r('bathtub', 1, 'anvil', [['copper-bar', 8]]);
r('washstand', 1, 'workbench', [['wood', 5], ['clay', 3], ['linen', 1]]);
r('screen', 1, 'loom', [['wood', 4], ['cave-silk', 4], ['chalk-dye', 1]]);
r('settle', 1, 'workbench', [['wood', 12]]);
r('stool', 1, 'workbench', [['wood', 3]]);
r('longbench', 1, 'workbench', [['wood', 5]]);
r('writing-desk', 1, 'workbench', [['wood', 10], ['parchment-bark', 2], ['tallow', 1]]);
r('globe', 1, 'scriptorium', [['wood', 4], ['parchment-bark', 4], ['copper-bar', 1], ['woad-dye', 1]]);
r('telescope', 1, 'tinker', [['copper-bar', 4], ['lens', 2]]);
r('harp', 1, 'workbench', [['wood', 8], ['cave-silk', 6], ['gilded-bar', 1]]);
r('organ', 1, 'tinker', [['wood', 20], ['copper-bar', 8], ['tanned-leather', 3]], 'plan:founders-plans');
r('music-box-stand', 1, 'tinker', [['wood', 2], ['spring', 1], ['gear', 1]]);
r('hanging-herbs', 1, 'hand', [['weld-dye', 1], ['cave-moss', 1], ['reed', 1]]);
r('wall-shelf', 1, 'workbench', [['wood', 3], ['clay', 2]]);
r('pot-rack', 1, 'anvil', [['copper-bar', 3], ['chain', 1]]);
r('wash-basin', 1, 'workbench', [['stone', 10], ['copper-bar', 1]]);
r('moonlit-vale', 1, 'scriptorium', [['linen', 1], ['wood', 2], ['woad-dye', 2], ['chalk-dye', 1]]);
r('sunlit-crossing', 1, 'scriptorium', [['linen', 1], ['wood', 2], ['weld-dye', 2], ['lichen-dye', 1]]);
r('dusk-over-the-moor', 1, 'scriptorium', [['linen', 1], ['wood', 2], ['madder-dye', 2], ['gloom-dye', 1]]);
r('portrait-unknown', 1, 'scriptorium', [['linen', 1], ['gilded-bar', 1], ['soot-dye', 1], ['chalk-dye', 1]]);
r('potted-fern', 1, 'hand', [['clay', 2], ['soil', 1], ['cave-moss', 1]]);
r('potted-glowmoss', 1, 'hand', [['clay', 2], ['soil', 1], ['glowmoss', 1]]);
r('potted-heather', 1, 'hand', [['clay', 2], ['soil', 1], ['petal', 1]]);
r('potted-tree', 1, 'workbench', [['clay', 4], ['soil', 2], ['sapling', 1], ['orchard-apple', 1]]);
r('founders-bust', 1, 'workbench', [['stone', 14]], 'plan:founders-plans');
r('pale-bust', 1, 'workbench', [['stone', 10], ['chalk-dye', 2]], 'plan:founders-plans');
r('knight-statue', 1, 'workbench', [['stone', 34], ['iron-bar', 1]], 'plan:founders-plans');
r('mourner-statue', 1, 'workbench', [['stone', 34], ['silver-bar', 1]], 'plan:founders-plans');
r('clay-vase', 1, 'kiln', [['clay', 3]]);
r('royal-vase', 1, 'kiln', [['clay', 3], ['gilded-bar', 1], ['chalk-dye', 1]]);
r('funeral-urn', 1, 'kiln', [['clay', 3], ['grave-ash', 2]]);
r('old-skull', 1, 'hand', [['bone', 4]]);
r('fish-tank', 1, 'kiln', [['glass', 6], ['silver-dace', 1], ['sand', 2]]);
r('trophy-heart', 1, 'workbench', [['root-heart', 1], ['wood', 6]]);
r('trophy-pearl', 1, 'jeweller', [['cistern-pearl', 1], ['silver-bar', 2]]);
r('trophy-mask', 1, 'workbench', [['nameless-mask', 1], ['royal-velvet', 2]]);

// ── Lamps, garden and yard ──────────────────────────────────────────────────
r('lamp-post', 1, 'anvil', [['iron-bar', 2], ['glass', 1], ['coal', 1]]);
r('brazier', 1, 'anvil', [['iron-bar', 3], ['coal', 3]]);
r('string-lights', 1, 'tinker', [['rope', 1], ['glass', 2], ['glowmoss', 2]]);
r('firefly-jar', 1, 'hand', [['glass', 1], ['glowmoss', 2]]);
r('moon-lamp', 1, 'jeweller', [['cut-moonpearl', 1], ['silver-bar', 2]]);
r('planter', 1, 'workbench', [['wood', 4], ['soil', 4]]);
r('scarecrow', 1, 'workbench', [['wood', 4], ['emberwheat', 4], ['linen', 1]]);
r('beehive', 1, 'workbench', [['reed', 8], ['wood', 2]]);
r('compost', 1, 'workbench', [['wood', 7]]);
r('timber-fence', 4, 'workbench', [['wood', 2]]);
r('iron-fence', 6, 'anvil', [['iron-bar', 1]]);
r('drystone', 4, 'hand', [['stone', 6]]);
r('garden-arch', 1, 'workbench', [['wood', 8], ['petal', 4]]);
r('trellis', 1, 'workbench', [['wood', 4], ['rope', 1]]);
r('birdbath', 1, 'workbench', [['stone', 8]]);
r('fountain', 1, 'workbench', [['stone', 40], ['copper-bar', 4], ['cut-sapphire', 1]], 'plan:founders-plans');
r('garden-bench', 1, 'workbench', [['wood', 4], ['stone', 4]]);
r('hay-bale', 1, 'hand', [['emberwheat', 6]]);
r('handcart', 1, 'workbench', [['wood', 12], ['nails', 4]]);
r('draw-well', 1, 'workbench', [['stone', 24], ['wood', 6], ['rope', 2]]);
r('wayboard', 1, 'workbench', [['wood', 4]]);
r('windchime', 1, 'workbench', [['copper-bar', 1], ['rope', 1]]);
r('flagpole', 1, 'workbench', [['wood', 6], ['linen', 1], ['madder-dye', 1]]);

// ── Machines and the watch ──────────────────────────────────────────────────
r('windwheel', 1, 'tinker', [['wood', 20], ['linen', 4], ['gear', 4]]);
r('waterwheel', 1, 'tinker', [['wood', 24], ['gear', 4], ['iron-bar', 2]]);
r('boiler', 1, 'tinker', [['copper-bar', 12], ['iron-bar', 6], ['ember-core', 1]]);
r('auto-smelter', 1, 'tinker', [['stone', 20], ['ember-core', 1], ['gear', 2]]);
r('drill', 1, 'tinker', [['iron-bar', 10], ['gear', 6], ['spring', 2], ['cut-diamond', 1]]);
r('harvester', 1, 'tinker', [['iron-bar', 5], ['gear', 3], ['spring', 1]]);
r('sprinkler', 1, 'tinker', [['copper-bar', 3], ['gear', 1]]);
r('mill', 1, 'tinker', [['stone', 20], ['gear', 2]]);
r('crusher', 1, 'tinker', [['iron-bar', 12], ['gear', 6], ['basalt-raw', 10]]);
r('hopper', 2, 'tinker', [['copper-bar', 1], ['gear', 1]]);
r('assembler', 1, 'tinker', [['silver-bar', 6], ['gear', 6], ['spring', 3], ['ember-core', 1]]);
r('ribbon-spool', 1, 'loom', [['linen', 1], ['madder-dye', 1]]);
r('lever', 1, 'tinker', [['iron-bar', 1], ['gear', 1]]);
r('floor-plate', 1, 'tinker', [['stone', 4], ['spring', 1]]);
r('dusk-eye', 1, 'tinker', [['glass', 2], ['silver-bar', 1], ['gear', 1]]);
r('hatch', 1, 'workbench', [['plank', 6], ['iron-bar', 1]]);
r('lift-wheel', 1, 'tinker', [['plank', 8], ['gear', 2], ['rope', 4]]);
r('ropeway', 2, 'tinker', [['wood', 10], ['rope', 6], ['gear', 1]]);
r('coop', 1, 'workbench', [['plank', 10], ['reed', 4]]);
r('manger', 1, 'workbench', [['plank', 6], ['rope', 1]]);
r('cat-basket', 1, 'workbench', [['reed', 6], ['linen', 1]]);
r('kennel', 1, 'workbench', [['plank', 12], ['iron-bar', 1]]);
r('chimney', 1, 'workbench', [['stone', 12], ['clay', 2]]);
r('clay-chimney', 1, 'furnace', [['clay', 8], ['stone', 4]]);
r('weathercock', 1, 'anvil', [['copper-bar', 2], ['iron-bar', 1]]);
r('awning', 1, 'loom', [['linen', 3], ['wood', 3], ['madder-dye', 1]]);
r('window-box', 1, 'workbench', [['wood', 3], ['soil', 1], ['petal', 2]]);
r('patchwork-quilt', 1, 'loom', [['fleece', 2], ['linen', 3], ['madder-dye', 1]]);
r('woollen-scarf', 1, 'loom', [['fleece', 2], ['madder-dye', 1]]);
r('spike-row', 2, 'anvil', [['iron-bar', 2]]);
r('watch-lamp', 1, 'anvil', [['silver-bar', 3], ['glass', 1], ['cut-moonpearl', 1]]);
r('bell-bow', 1, 'tinker', [['iron-bar', 6], ['spring', 2], ['cave-silk', 4]]);
r('alarm-bell', 1, 'anvil', [['copper-bar', 4], ['chain', 1]]);
r('portcullis', 1, 'anvil', [['iron-bar', 8], ['chain', 2]]);
r('ward-stone', 1, 'jeweller', [['stone', 10], ['cut-amethyst', 1], ['soul-shard', 10]]);

// ── Pot, press and still ────────────────────────────────────────────────────
const cook = (out: string, n: number, ...needs: ReadonlyArray<readonly [string, number]>) => r(out, n, 'cookfire', needs);
cook('bread', 2, ['flour', 2]);
cook('fried-eggs', 1, ['egg', 2], ['salt', 1]);
cook('custard', 2, ['egg', 3], ['honey', 1]);
cook('griddle-cakes', 2, ['egg', 1], ['flour', 2], ['honeyberry', 2]);
cook('roast', 1, ['meat', 1], ['salt', 1]);
cook('skewer', 1, ['palecap', 2], ['bloodcap', 1]);
cook('berry-tart', 2, ['flour', 1], ['honeyberry', 4]);
cook('root-stew', 2, ['roundroot', 3], ['meat', 1]);
cook('fish-supper', 1, ['silver-dace', 1], ['salt', 1]);
cook('squash-pie', 2, ['sunsquash', 1], ['flour', 2]);
cook('moonbean-soup', 2, ['moonbean', 3], ['salt', 1]);
cook('cinder-curry', 2, ['cindercorn', 2], ['firecap', 2], ['meat', 1]);
cook('fogleaf-rolls', 2, ['fogleaf', 2], ['palecap', 1]);
cook('honey-cake', 2, ['honey', 1], ['flour', 2]);
cook('glow-jelly', 2, ['glowgourd', 1], ['honeyberry', 2]);
cook('delvers-pasty', 2, ['flour', 2], ['meat', 1], ['roundroot', 1]);
cook('bone-broth', 2, ['bone', 4], ['fogleaf', 1], ['salt', 1]);
cook('salt-fish', 1, ['mud-tench', 1], ['salt', 2]);
cook('candied-petals', 3, ['petal', 6], ['honey', 1]);
r('feast', 1, 'cookfire', [['roast', 2], ['squash-pie', 1], ['bread', 2], ['mead', 1]], 'who:halla:2');
cook('frost-tea', 2, ['snowbell', 1]);
cook('toddy', 2, ['firecap', 1], ['honey', 1]);
r('mead', 3, 'alembic', [['honey', 2]]);
r('sorrow-wine', 3, 'alembic', [['sorrowgrape', 4]]);
r('remembering-tea', 2, 'cookfire', [['rememberance', 1], ['honey', 1]]);
const brew = (out: string, n: number, needs: ReadonlyArray<readonly [string, number]>, learn?: string) => r(out, n, 'alembic', [['glass', 1], ...needs], learn);
brew('mending-draught', 2, [['bloodcap', 3]]);
brew('deep-mending-draught', 2, [['bloodcap', 5], ['radiant-ichor', 1]], 'plan:brewers-notes');
brew('warding-draught', 2, [['cave-moss', 3], ['iron-raw', 1]]);
brew('ironhide-draught', 2, [['cave-moss', 4], ['basalt-raw', 2], ['bog-ichor', 1]], 'plan:brewers-notes');
brew('delvers-draught', 2, [['firecap', 1], ['cindercorn', 1]]);
brew('veinsight-tonic', 2, [['glowmoss', 2], ['moonbean', 1]]);
brew('quickstep-draught', 2, [['honeyberry', 3], ['crow-feather', 2]]);
brew('wildblood-draught', 2, [['bloodcap', 3], ['bog-ichor', 2]], 'plan:brewers-notes');
brew('soulward-draught', 2, [['snowbell', 2], ['soul-shard', 3]]);
brew('tonic-of-embers', 2, [['emberdust', 2], ['firecap', 1]]);
brew('kindling-tonic', 2, [['emberdust', 1], ['resin', 1]]);
brew('sunwater-draught', 2, [['glowmoss', 3], ['weld-dye', 1]]);
brew('clearsight-draught', 2, [['crystal-dust', 3], ['snowbell', 1]], 'plan:brewers-notes');
brew('stillwater-draught', 2, [['fogleaf', 1], ['blind-cavefish', 1]]);
brew('wildfire-flask', 3, [['brimstone', 2], ['emberdust', 1]]);
brew('frostwater-phial', 3, [['snowbell', 2]]);
brew('gloom-phial', 2, [['gloomcap', 3], ['gloom-ichor', 1]]);
brew('flash-phial', 2, [['crystal-dust', 2], ['kindled-ember', 1]]);
r('blast-charge', 4, 'tinker', [['brimstone', 3], ['coal', 2], ['rope', 1]]);

// ── Tools for the field, and trinkets one can set oneself ───────────────────
r('hoe', 1, 'workbench', [['wood', 4], ['stone', 3]]);
r('watering-can', 1, 'furnace', [['copper-bar', 3]]);
r('bucket', 1, 'workbench', [['wood', 6], ['rope', 1]]);
r('fishing-rod', 1, 'workbench', [['wood', 4], ['cave-silk', 2]]);
r('grapple', 1, 'anvil', [['iron-bar', 3], ['rope', 6], ['chain', 1]]);
const set = (out: string, ...needs: ReadonlyArray<readonly [string, number]>) => r(out, 1, 'jeweller', needs, 'plan:jewellers-folio');
set('diggers-band', ['copper-bar', 3], ['cut-topaz', 1]);
set('lamplighters-ring', ['silver-bar', 3], ['cut-topaz', 1], ['glowmoss', 4]);
set('tidewater-amulet', ['silver-bar', 3], ['cut-sapphire', 2]);
set('kindling-amulet', ['ember-bar', 3], ['cut-ruby', 2]);
set('hearthfire-ring', ['ember-bar', 4], ['cut-ruby', 1], ['kindled-ember', 3]);
set('verdant-charm', ['gilded-bar', 2], ['cut-emerald', 2]);
set('spark-charm', ['gilded-bar', 2], ['cut-topaz', 2]);
set('wardens-ring', ['iron-bar', 4], ['cut-amethyst', 2]);
set('deepwatch-amulet', ['gilded-bar', 3], ['cut-amethyst', 2], ['lens', 1]);
set('oathkeepers-ring', ['silver-bar', 4], ['cut-diamond', 1]);
set('gloom-charm', ['obsidian-raw', 3], ['cut-moonpearl', 1], ['gloom-ichor', 3]);
r('kindling-wand', 1, 'deepforge', [['ember-bar', 6], ['cut-ruby', 2], ['emberdust', 6]], 'plan:rite-of-kindling');
r('first-flame-staff', 1, 'deepforge', [['ember-bar', 8], ['wood', 10], ['kiln-heart', 1]], 'plan:rite-of-kindling');
r('cloister-staff', 1, 'workbench', [['wood', 12], ['root-heart', 1], ['silver-bar', 2]], 'plan:rite-of-kindling');
r('deepvein-staff', 1, 'deepforge', [['gilded-bar', 8], ['lantern-eye', 1], ['crystal-dust', 10]], 'plan:rite-of-kindling');
r('emberwake', 1, 'deepforge', [['ember-bar', 12], ['kiln-heart', 1]], 'plan:rite-of-kindling');
r('moonlit-glaive', 1, 'anvil', [['silver-bar', 12], ['cut-moonpearl', 2]], 'hearth:5');
r('dawn-repeater', 1, 'deepforge', [['star-bar', 6], ['spring', 6], ['cave-silk', 8]], 'hearth:7');
r('sunbreaker', 1, 'deepforge', [['star-bar', 8], ['gilded-bar', 8], ['dawn-plume', 3]], 'hearth:7');
r('gatesworn-greatblade', 1, 'deepforge', [['gatesteel-bar', 20], ['quarter-seal', 1], ['cut-diamond', 2]], 'hearth:8');
r('the-last-ember', 1, 'deepforge', [['nameless-mask', 1], ['star-bar', 6], ['ember-core', 4]], 'hearth:9');

export const RECIPES: readonly Recipe[] = Object.freeze(list);

// ── What things are worth ───────────────────────────────────────────────────
/** Work is worth something: a made thing fetches this much more than what went into it. */
const CRAFT = 1.18;
/** Building stuff is made by the dozen and sold by nobody. */
const settled = new Map<string, number>();
for (const it of ITEMS.values()) if (it.worth > 0) settled.set(it.id, it.worth);
for (let pass = 0; pass < 40; pass++) {
  let moved = false;
  for (const q of list) {
    const it = itemOf(q.out);
    if (it.worth > 0) continue;
    let sum = 0;
    let known = true;
    for (const [id, n] of q.needs) { const w = settled.get(id); if (w === undefined) { known = false; break; } sum += w * n; }
    if (!known) continue;
    const w = Math.max(1, Math.round((sum * CRAFT * (it.kind === 'food' || it.kind === 'drink' || it.kind === 'draught' ? 1.25 : 1)) / q.n));
    const was = settled.get(q.out);
    // Of two ways to make a thing the cheaper sets its price, so the dearer never pays.
    if (was === undefined || w < was) { settled.set(q.out, w); moved = true; }
  }
  if (!moved) break;
}
settleWorth(settled);

const byOut = new Map<string, Recipe[]>();
for (const q of list) (byOut.get(q.out) ?? byOut.set(q.out, []).get(q.out)!).push(q);
export const recipesFor = (id: string): readonly Recipe[] => byOut.get(id) ?? [];
