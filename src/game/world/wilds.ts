/**
 * The Wildlands (T-069, D-053, D-054): the surface open world east of Feilheim, painted by the world painter from the
 * fixed seed, in the kingdom's own art (the theme `kingdom`: its ground, red grass and night sky), with biomes along
 * its length: the Feilheim Reach (graves and dead trees, as in the town), the Ashwood (a dense dead forest) and
 * Frostfell (snow over high ground), and beyond them the East Road's far reaches (T-099, D-077): the Barrow Moor, the Bonefields, the
 * Cinder Wastes, the Thornwood and the Hollow Crown; and past the maps' edge the Far Road (T-138): the Sunken Shore, the
 * Gallowmarch, the Glass Nave, the Pale Orchard and the Last Dark. Under the grass lie soil, rock, caves and
 * ore, to be dug and built on. Foes walk the land, more of them the further east, and a few sites may hold a rare
 * boss (the foe factory decides, per visit, whether the boss is there).
 *
 * Legend: '.' air, '#' the kingdom's ground (its top drawn with grass, or snow in Frostfell), 'r' rock, 'd' soil
 * pockets, 'u' 'i' 'v' ore, 'q' 'b' forage set into the ground (T-068), 'B' the stone walls at the world's ends,
 * 'w' ward stone at the bottom.
 *
 * Pure and deterministic, like the Undercroft: no Math.random, Date or the game's rng. A change to the land must bump
 * WILDS_VERSION and move the pin in tests/wilds.test.ts (saved edits of changed chunks are skipped).
 */
import { DREADS, DREAD_SITES } from '../data/dreads.ts';
import { HORRORS, HORROR_SITES, WATCHFIRES } from '../data/horrors.ts';
import { ROAD_BOSSES } from '../data/road.ts';
import { WAYSTONES, waySpawn, type Land } from '../data/waystones.ts';
import { doorSpawns, raise, RUIN_EASE, RUIN_EDGE, siteRuins } from './ruins.ts';
import { delve } from '../data/delves.ts';
import { Grid, WORLD_SEED, fbm, hash32, rand01 } from './paint.ts';
import type { AreaDef, EntityDef } from './types.ts';

export const WILDS_COLS = 8320;
export const WILDS_ROWS = 112;
export const WILDS_VERSION = 4;
/** The ground's resting height: the sky's horizon sits on it (`AreaDef.skyRow`). */
export const WILDS_SURFACE = 40;

const COLS = WILDS_COLS;
const ROWS = WILDS_ROWS;
const T = 16;
const px = (c: number) => c * T + T / 2;
const feet = (r: number) => r * T;
const SALT = { hill: 31, mount: 32, soil: 33, cave: 34, vein: 35, forage: 36, decor: 37, pocket: 38, foe: 39, shape: 40 } as const;

/**
 * The biomes from west to east, one letter each in `AreaDef.biomes`: where each starts, how high its hills run, and
 * the shape of its land: `gully` cuts dips, `jag` adds short sharp rises (and ash dunes), `plateau` raises flat
 * ruin shelves. Foes stand about one per `every` columns, picked from `foes`.
 */
export const BIOMES = [
  { id: 'r', name: 'The Feilheim Reach', subtitle: 'The road east of the town', from: 0, hills: 3, mount: 0, gully: 0, jag: 0, plateau: 0, every: 70, foes: ['hound', 'wight'] },
  { id: 'f', name: 'The Ashwood', subtitle: 'Where the old trees died standing', from: 400, hills: 6, mount: 0, gully: 0, jag: 0, plateau: 0, every: 55, foes: ['beetle', 'thorn', 'hound'] },
  { id: 's', name: 'Frostfell', subtitle: 'Snow on the high ground', from: 820, hills: 7, mount: 15, gully: 0, jag: 0, plateau: 0, every: 45, foes: ['wight', 'rustknight', 'hound'] },
  { id: 'm', name: 'The Barrow Moor', subtitle: 'Mist over the barrows of forgotten kings', from: 1280, hills: 2, mount: 0, gully: 0, jag: 0, plateau: 0, every: 40, foes: ['wight', 'hound', 'ghoul'] },
  { id: 'b', name: 'The Bonefields', subtitle: 'Where the old beasts lay down to die', from: 2040, hills: 5, mount: 0, gully: 6, jag: 0, plateau: 0, every: 34, foes: ['beetle', 'rustknight', 'wight', 'bloat'] },
  { id: 'c', name: 'The Cinder Wastes', subtitle: 'Ash and ember under a burning mountain', from: 2800, hills: 5, mount: 4, gully: 0, jag: 3, plateau: 0, every: 30, foes: ['imp', 'hound', 'beetle'] },
  { id: 't', name: 'The Thornwood', subtitle: 'The briars that drink the dusk', from: 3560, hills: 7, mount: 0, gully: 0, jag: 0, plateau: 0, every: 27, foes: ['thorn', 'beetle', 'imp', 'stalker'] },
  { id: 'h', name: 'The Hollow Crown', subtitle: 'The fallen city where the maps end', from: 4320, hills: 1, mount: 0, gully: 0, jag: 0, plateau: 4, every: 24, foes: ['rustknight', 'imp', 'wight', 'lantern'] },
  // The Far Road (T-138): each land holds one horror, and each horror is worse than the last.
  { id: 'd', name: 'The Sunken Shore', subtitle: 'The bells still ring beneath the black water', from: 5120, hills: 2, mount: 0, gully: 2, jag: 0, plateau: 0, every: 23, foes: ['ghoul', 'thorn', 'bloat', 'lantern'] },
  { id: 'g', name: 'The Gallowmarch', subtitle: 'Everyone who turned back is still here', from: 5760, hills: 5, mount: 0, gully: 0, jag: 0, plateau: 0, every: 22, foes: ['hound', 'ghoul', 'flayer', 'stalker'] },
  { id: 'n', name: 'The Glass Nave', subtitle: 'A cathedral with no walls, and the hymn has not stopped', from: 6400, hills: 1, mount: 0, gully: 0, jag: 0, plateau: 3, every: 21, foes: ['rustknight', 'lantern', 'stalker'] },
  { id: 'a', name: 'The Pale Orchard', subtitle: 'It flowers all year. Do not ask on what', from: 7040, hills: 7, mount: 0, gully: 0, jag: 0, plateau: 0, every: 20, foes: ['bloat', 'thorn', 'ghoul', 'flayer'] },
  { id: 'e', name: 'The Last Dark', subtitle: 'Where the sun went', from: 7680, hills: 4, mount: 3, gully: 2, jag: 2, plateau: 0, every: 19, foes: ['flayer', 'stalker', 'lantern', 'imp'] },
] as const;

/** Every foe kind the Wildlands place, and the rare bosses (a site's factory decides whether the boss is there). */
export const WILDS_FOES = ['wight', 'hound', 'beetle', 'imp', 'thorn', 'rustknight', 'ghoul', 'lantern', 'flayer', 'stalker', 'bloat'] as const;
export const WILDS_BOSSES = ROAD_BOSSES;
/** The flier is set down this many tiles above the ground (the Imp lifts itself a little more). */
export const FLIER_LIFT = 1;

/** The rare-boss sites: which boss, in which biome, and where across the biome (0 = its west border, 1 = its east). */
export const BOSS_SITES = [
  { foe: 'moorking', biome: 'm', at: 0.3 },
  { foe: 'moorking', biome: 'm', at: 0.75 },
  { foe: 'colossus', biome: 'b', at: 0.3 },
  { foe: 'colossus', biome: 'b', at: 0.75 },
  { foe: 'wyrm', biome: 'c', at: 0.3 },
  { foe: 'wyrm', biome: 'c', at: 0.75 },
  { foe: 'moorking', biome: 't', at: 0.3 },
  { foe: 'colossus', biome: 't', at: 0.75 },
  { foe: 'wyrm', biome: 'h', at: 0.3 },
  { foe: 'moorking', biome: 'h', at: 0.75 },
  ...DREAD_SITES,
  ...HORROR_SITES,
] as const;

/** The biome at column `c`. */
export function biomeAt(c: number): (typeof BIOMES)[number] {
  let b: (typeof BIOMES)[number] = BIOMES[0];
  for (const x of BIOMES) if (c >= x.from) b = x;
  return b;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The horrors' own ground: level for this many columns either side, easing back into the land over as many again. */
const ARENA = 15;
export const ARENAS: readonly { foe: string; biome: string; col: number }[] = HORROR_SITES.map((s) => {
  const i = BIOMES.findIndex((b) => b.id === s.biome);
  const to = (BIOMES[i + 1]?.from ?? WILDS_COLS - 16) - 1;
  return { foe: s.foe, biome: s.biome, col: Math.round(BIOMES[i].from + (to - BIOMES[i].from) * s.at) };
});
const inArena = (c: number) => ARENAS.some((a) => Math.abs(a.col - c) <= ARENA);

/** The column a share `at` of the way across a land. */
const across = (biome: string, at: number): number => {
  const i = BIOMES.findIndex((b) => b.id === biome);
  return Math.round(BIOMES[i].from + ((BIOMES[i + 1]?.from ?? WILDS_COLS - 16) - 1 - BIOMES[i].from) * at);
};
/** Where the search for each fire's level spot starts (it goes west): its own place, or a short walk before a horror. */
const FIRE_FROM = WATCHFIRES.map((f) => ('at' in f ? across(f.biome, f.at) : ARENAS.find((a) => a.biome === f.biome)!.col - ARENA * 2 - 6));

/** The ruins (T-142), clear of the horrors and their fires, the roaming bosses and the other fires. */
export const RUIN_SITES = siteRuins(BIOMES, WILDS_COLS - 24, [
  ...ARENAS.map((a) => [a.col - 46, a.col + 34] as const),
  ...BOSS_SITES.filter((s) => !ARENAS.some((a) => a.foe === s.foe)).map((s) => [across(s.biome, s.at) - 30, across(s.biome, s.at) + 30] as const),
  ...FIRE_FROM.map((c) => [c - 26, c + 15] as const),
]);
/** Whether column `c` is a ruin's, or within `pad` of one. */
export const inRuin = (c: number, pad = 0): boolean => ruinGap[c] <= pad;
/** Columns from each column to the nearest ruin (0 in one, at most 255): asked many times while the land is painted. */
const ruinGap = new Uint8Array(WILDS_COLS).fill(255);
for (const s of RUIN_SITES) for (let c = Math.max(0, s.c0 - 60); c <= Math.min(WILDS_COLS - 1, s.c1 + 60); c++) ruinGap[c] = Math.min(ruinGap[c], c < s.c0 ? s.c0 - c : c > s.c1 ? c - s.c1 : 0);

/** Silver lies under these biomes. */
const SILVER: readonly string[] = ['s', 'h', 'n', 'e'];
/** No foe this close to the gate; foes at least this far apart; nothing ordinary this close to a rare-boss site. */
const FOE_FROM = 40;
const FOE_GAP = 10;
const SITE_CLEAR = 24;

interface Relief {
  hills: number;
  mount: number;
  gully: number;
  jag: number;
  plateau: number;
}

/** A biome's land shape at `c`, blended over 48 columns at each border so the land never steps. */
function relief(c: number): Relief {
  const out: Relief = { hills: BIOMES[0].hills, mount: BIOMES[0].mount, gully: 0, jag: 0, plateau: 0 };
  for (let i = 1; i < BIOMES.length; i++) {
    const t = smooth(Math.max(0, Math.min(1, (c - BIOMES[i].from + 24) / 48)));
    if (t === 0) break;
    const b = BIOMES[i];
    out.hills += (b.hills - out.hills) * t;
    out.mount += (b.mount - out.mount) * t;
    out.gully += (b.gully - out.gully) * t;
    out.jag += (b.jag - out.jag) * t;
    out.plateau += (b.plateau - out.plateau) * t;
  }
  return out;
}

/**
 * The ground's top row per column: rolling hills, mountains in Frostfell, flat by the gate. No step is more than two
 * rows, so the land is walked without a pick (the jump clears about two and three-quarter tiles).
 */
export function surface(): number[] {
  const h: number[] = [];
  for (let c = 0; c < COLS; c++) {
    const { hills, mount, gully, jag, plateau } = relief(c);
    const rise = (fbm(WORLD_SEED, SALT.hill, c, 0, 56, 1, 4) - 0.5) * 2 * hills;
    let peak = Math.max(0, fbm(WORLD_SEED, SALT.mount, c, 0, 90, 1, 3) - 0.42) * 2.4 * mount;
    // The far biomes' own shapes (all zero in the first three, so their land is as it was).
    if (gully) peak -= Math.max(0, 0.36 - fbm(WORLD_SEED, SALT.shape, c, 0, 34, 1, 2)) * 4 * gully;
    if (jag) peak += (fbm(WORLD_SEED, SALT.shape + 1, c, 0, 7, 1, 2) - 0.5) * 2 * jag + (1 - Math.abs((c % 19) / 9.5 - 1)) * jag * 0.6;
    if (plateau) peak += (fbm(WORLD_SEED, SALT.shape + 2, c, 0, 30, 1, 1) > 0.55 ? 1 : 0) * plateau;
    // By the gate the road runs level, then the land wakes over 24 columns.
    const calm = smooth(Math.max(0, Math.min(1, (c - 12) / 24)));
    h.push(Math.round(WILDS_SURFACE - (rise + peak) * calm));
  }
  // Level ground where the horrors wait, so a fight is lost to them and not to a slope.
  for (const a of ARENAS) {
    const level = h[a.col];
    for (let c = a.col - ARENA * 2; c <= a.col + ARENA * 2; c++) {
      const t = smooth(Math.max(0, Math.min(1, (Math.abs(c - a.col) - ARENA) / ARENA)));
      h[c] = Math.round(level + (h[c] - level) * t);
    }
  }
  // And under the ruins (T-142), so each stands as it was drawn.
  for (const s of RUIN_SITES) {
    const a = s.c0 - RUIN_EDGE;
    const b = s.c1 + RUIN_EDGE;
    const level = h[Math.round((a + b) / 2)];
    for (let c = a - RUIN_EASE; c <= b + RUIN_EASE; c++) {
      const t = smooth(Math.max(0, Math.min(1, (c < a ? a - c : c > b ? c - b : 0) / RUIN_EASE)));
      h[c] = Math.round(level + (h[c] - level) * t);
    }
  }
  // No step of more than two rows, either way.
  for (let pass = 0; pass < 2; pass++)
    for (let c = 1; c < COLS; c++) {
      const d = h[c] - h[c - 1];
      if (d > 2) h[c] = h[c - 1] + 2;
      else if (d < -2) h[c] = h[c - 1] - 2;
    }
  return h;
}

export function wilds(): AreaDef {
  const g = new Grid(COLS, ROWS, '.');
  const top = surface();
  const biomes = Array.from({ length: COLS }, (_, c) => biomeAt(c).id).join('');

  // Strata: the kingdom's ground for a few rows under the grass, then rock with soil pockets.
  for (let c = 0; c < COLS; c++) {
    const soil = top[c] + 7 + Math.round(fbm(WORLD_SEED, SALT.soil, c, 0, 30, 1, 2) * 5);
    for (let r = top[c]; r < ROWS; r++) {
      if (r < soil) g.set(c, r, '#');
      else g.set(c, r, fbm(WORLD_SEED, SALT.pocket, c, r, 22, 12) > 0.68 ? 'd' : 'r');
    }
  }

  // Caves under the ground, never closer than ten rows to the grass, so the surface stays whole.
  for (let c = 1; c < COLS - 1; c++)
    for (let r = top[c] + 10; r < ROWS - 3; r++) {
      const depth = Math.min(1, (r - top[c] - 10) / 30);
      if (fbm(WORLD_SEED, SALT.cave, c, r, 26, 12, 3) > 0.64 - depth * 0.06) g.set(c, r, '.');
    }
  // Every cave run at least three tall, grown downward, so nothing reads as a slit.
  for (let c = 1; c < COLS - 1; c++) {
    let r = top[c] + 10;
    while (r < ROWS - 3) {
      if (g.at(c, r) !== '.') {
        r++;
        continue;
      }
      let end = r;
      while (end + 1 < ROWS - 3 && g.at(c, end + 1) === '.') end++;
      for (let k = end - r + 1; k < 3 && end + 1 < ROWS - 3; k++) g.set(c, ++end, '.');
      r = end + 1;
    }
  }

  // Ore in the rock: copper near, iron deeper, silver under Frostfell's mountains and the Hollow Crown.
  const VEINS = [
    { ch: 'u', min: 12, max: 60, per: 3, len: 6, snow: false },
    { ch: 'i', min: 34, max: 70, per: 2, len: 5, snow: false },
    { ch: 'v', min: 40, max: 72, per: 2, len: 4, snow: true },
  ] as const;
  const silverAt = (c: number) => SILVER.includes(biomeAt(c).id);
  VEINS.forEach((v, vi) => {
    for (let cy = 0; cy < Math.ceil(ROWS / 32); cy++)
      for (let cx = 0; cx < COLS / 32; cx++)
        for (let n = 0; n < v.per; n++) {
          const h = hash32(WORLD_SEED, cx * 8 + n, cy, (SALT.vein * 10 + vi) * 1000);
          let c = cx * 32 + (h % 32);
          if (v.snow && !silverAt(c)) continue;
          let r = cy * 32 + ((h >>> 8) % 32);
          if (r - top[Math.min(COLS - 1, c)] < v.min || r - top[Math.min(COLS - 1, c)] > v.max) continue;
          for (let s = 0; s < v.len; s++) {
            if (g.at(c, r) === 'r') g.set(c, r, v.ch);
            const k = hash32(WORLD_SEED, c, r, (SALT.vein * 10 + vi) * 1000 + 1 + s);
            c = Math.max(1, Math.min(COLS - 2, c + ((k & 3) - 1)));
            r = Math.max(top[c] + 2, Math.min(ROWS - 4, r + (((k >>> 2) & 3) - 1)));
          }
        }
  });

  // The world's ends: stone walls to the sky at both sides, ward stone at the bottom.
  for (let r = 0; r < ROWS; r++) {
    g.set(0, r, 'B');
    g.set(COLS - 1, r, 'B');
  }
  for (let c = 0; c < COLS; c++) for (let r = ROWS - 2; r < ROWS; r++) g.set(c, r, 'w');

  // Forage set into the ground (T-068): twigs where the trees are, stones on open ground and on cave floors.
  for (let c = 8; c < COLS - 8; c++) {
    if (inArena(c) || inRuin(c, RUIN_EDGE)) continue;
    const b = biomeAt(c).id;
    const h = hash32(WORLD_SEED, c, top[c], SALT.forage);
    const every = b === 'f' || b === 't' ? 6 : 11;
    if (h % every === 0 && g.at(c, top[c] - 1) === '.') g.set(c, top[c] - 1, b === 'f' || b === 't' || ((b === 'r' || b === 'm' || b === 'a' || b === 'g') && (h & 16)) ? 'q' : 'b');
  }
  for (let c = 2; c < COLS - 2; c++)
    for (let r = top[c] + 11; r < ROWS - 3; r++)
      if (g.at(c, r) === '.' && g.at(c, r + 1) === 'r' && g.at(c, r - 1) === '.' && hash32(WORLD_SEED, c, r, SALT.forage) % 23 === 0) g.set(c, r, 'b');

  // What stands on the land: graves and dead trees in the Reach, a dense dead wood in the Ashwood, rocks and the odd
  // dead tree in Frostfell; further east barrows and standing stones, old bones, ash and rock, briars, and the fallen
  // city's statues, tombs and broken pillars. Decor only: it does not block, and it stands back from the gate.
  const entities: EntityDef[] = [];
  const doors: Record<string, [number, number]> = {};
  for (const s of RUIN_SITES) {
    entities.push(...raise(g, s, top[s.c0]));
    Object.assign(doors, doorSpawns(s, top[s.c0]));
  }
  const on = (c: number) => ({ x: px(c), y: feet(top[c]) });
  const deco = (c: number, sprite: string, back = false): void => {
    entities.push(back ? { kind: 'decor', ...on(c), sprite, back: true } : { kind: 'decor', ...on(c), sprite });
  };
  // The Far Road's great props stand apart from each other; small growth fills between. [chance, sprite, light, room]
  const FAR: Record<string, readonly (readonly [number, string, number, number])[]> = {
    d: [[0.022, 'far.steeple', 46, 12], [0.04, 'far.wreck', 34, 11], [0.065, 'far.bell', 22, 9], [0.15, 'far.reeds', 14, 5]],
    g: [[0.03, 'far.gallows', 0, 10], [0.055, 'far.cage', 30, 8], [0.08, 'far.wheel', 0, 9], [0.12, 'far.stakes', 18, 7]],
    n: [[0.04, 'far.window', 62, 11], [0.06, 'far.pipes', 24, 11], [0.085, 'far.mourner', 24, 9], [0.12, 'far.candles', 44, 8]],
    a: [[0.07, 'far.blossom', 40, 8], [0.11, 'far.sapling', 18, 5], [0.14, 'far.roots', 18, 9], [0.16, 'far.skulls', 30, 8]],
    e: [[0.03, 'far.obelisk', 50, 10], [0.055, 'far.shards', 34, 10], [0.075, 'far.hand', 42, 11], [0.1, 'far.chains', 26, 11]],
  };
  const FILL: Record<string, readonly (readonly [number, string])[]> = {
    d: [[0.04, 'prop.rock'], [0.06, 'prop.wisp'], [0.08, 'prop.bones']],
    g: [[0.04, 'prop.crow'], [0.08, 'prop.bones'], [0.12, 'prop.bush'], [0.14, 'prop.swordstone']],
    n: [[0.03, 'prop.rock'], [0.05, 'prop.candles'], [0.065, 'prop.wisp']],
    a: [[0.07, 'prop.bones'], [0.09, 'prop.wisp']],
    e: [[0.07, 'prop.rock'], [0.11, 'prop.bones'], [0.125, 'prop.wisp']],
  };
  // The watchfires, on level ground with nothing over them: two along the old road, two a short walk before a horror.
  const fires = WATCHFIRES.map((f, i) => {
    let c = FIRE_FROM[i];
    while (top[c - 1] !== top[c] || top[c + 1] !== top[c] || g.at(c, top[c] - 1) !== '.') c--;
    entities.push({ kind: 'shrine', ...on(c), sprite: 'prop.shrine', id: f.id, name: f.name, verb: 'Rest' });
    return { id: f.id, col: c };
  });
  // A waystone a few steps into each land (T-144), on the first level spot clear of ruins and fires.
  const ways = BIOMES.map((b, i) => {
    for (let c = b.from + (i ? 7 : 22); ; c++) {
      if (top[c - 1] !== top[c] || top[c + 1] !== top[c] || g.at(c, top[c] - 1) !== '.' || inRuin(c, 4) || fires.some((f) => Math.abs(f.col - c) < 8)) continue;
      const land = b.id as Land;
      entities.push({ kind: 'tablet', ...on(c), id: waySpawn(land), sprite: 'way.stone', name: WAYSTONES[land].name, verb: 'Wake', back: true, glow: [46, 0.7] });
      return { id: waySpawn(land), col: c };
    }
  });
  const byWay = (c: number, pad: number) => ways.some((w) => Math.abs(w.col - c) < pad);
  let clear = 0;
  for (let c = 5120 + 14; c < COLS - 22; c++) {
    if (g.at(c, top[c] - 1) !== '.') continue;
    if (fires.some((f) => Math.abs(f.col - c) < 6) || byWay(c, 4) || inRuin(c, 5)) continue;
    const b = biomeAt(c).id;
    const level = top[c - 1] === top[c] && top[c + 1] === top[c];
    const roll = rand01(WORLD_SEED, c, 0, SALT.decor);
    const big = c >= clear && level && !inArena(c) && !byWay(c, 9) ? FAR[b].find((p) => roll < p[0]) : undefined;
    if (big) {
      entities.push({ kind: 'decor', ...on(c), sprite: big[1], back: true, ...(big[2] ? { glow: [big[2], 0.75] as [number, number] } : {}) });
      clear = c + big[3];
    } else {
      const low = rand01(WORLD_SEED, c, 5, SALT.decor);
      const small = FILL[b].find((p) => low < p[0]);
      if (small && !inArena(c)) deco(c, small[1]);
    }
  }
  // A lit pair stands at the edge of each horror's ground, so it is seen before it is entered.
  const GATE: Record<string, string> = { d: 'far.steeple', g: 'far.gallows', n: 'far.window', a: 'far.blossom', e: 'far.obelisk' };
  for (const a of ARENAS) for (const s of [-1, 1]) entities.push({ kind: 'decor', ...on(a.col + s * (ARENA - 1)), sprite: GATE[a.biome], back: true, glow: [56, 0.9] });
  for (let c = 26; c < 5120; c++) {
    if (g.at(c, top[c] - 1) !== '.' || inRuin(c, 2) || fires.some((f) => Math.abs(f.col - c) < 4) || byWay(c, 3)) continue;
    const b = biomeAt(c).id;
    const roll = rand01(WORLD_SEED, c, 0, SALT.decor);
    const level = top[c - 1] === top[c] && top[c + 1] === top[c];
    if (b === 'r') {
      if (roll < 0.05 && level) entities.push({ kind: 'decor', ...on(c), sprite: roll < 0.025 ? 'prop.grave' : 'prop.tomb', back: true });
      else if (roll < 0.08) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.deadtree', back: true });
      else if (roll < 0.11) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.bush' });
      else if (roll < 0.13) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.cross', back: true });
    } else if (b === 'f') {
      if (roll < 0.2) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.deadtree', back: true });
      else if (roll < 0.26) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.fern' });
      else if (roll < 0.3) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.mushroom' });
      else if (roll < 0.33) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.bush' });
    } else if (b === 's') {
      if (roll < 0.05) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.rock' });
      else if (roll < 0.07) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.deadtree', back: true });
      else if (roll < 0.08 && level) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.runestone', back: true });
    } else if (b === 'm') {
      // The moor: barrows, standing stones, graves in the mist, crows and the odd wisp.
      if (roll < 0.006 && level) deco(c, 'prop.mausoleum', true);
      else if (roll < 0.03 && level) deco(c, 'prop.runestone', true);
      else if (roll < 0.05 && level) deco(c, roll < 0.04 ? 'prop.grave' : 'prop.tomb', true);
      else if (roll < 0.07) deco(c, 'prop.bush');
      else if (roll < 0.08) deco(c, 'prop.cross', true);
      else if (roll < 0.09) deco(c, 'prop.deadtree', true);
      else if (roll < 0.095) deco(c, 'prop.crow');
      else if (roll < 0.1) deco(c, 'prop.wisp');
    } else if (b === 'b') {
      // The Bonefields: bones everywhere, the odd sword left standing, bare rock.
      if (roll < 0.07) deco(c, 'prop.bones');
      else if (roll < 0.1) deco(c, 'prop.rock');
      else if (roll < 0.11 && level) deco(c, 'prop.swordstone', true);
      else if (roll < 0.125) deco(c, 'prop.deadtree', true);
      else if (roll < 0.135 && level) deco(c, 'prop.grave', true);
      else if (roll < 0.14) deco(c, 'prop.crow');
    } else if (b === 'c') {
      // The Cinder Wastes: rock and burnt stumps, bones half-buried in the ash.
      if (roll < 0.06) deco(c, 'prop.rock');
      else if (roll < 0.09) deco(c, 'prop.deadtree', true);
      else if (roll < 0.11) deco(c, 'prop.bones');
      else if (roll < 0.115 && level) deco(c, 'prop.urn');
    } else if (b === 't') {
      // The Thornwood: dead trees close together, briar bushes, ferns and toadstools.
      if (roll < 0.22) deco(c, 'prop.deadtree', true);
      else if (roll < 0.32) deco(c, 'prop.bush');
      else if (roll < 0.37) deco(c, 'prop.fern');
      else if (roll < 0.41) deco(c, 'prop.mushroom');
      else if (roll < 0.42) deco(c, 'prop.wisp');
    } else {
      // The Hollow Crown: the fallen city's statues, tombs, banners, broken pillars and lamps.
      if (roll < 0.012 && level) deco(c, 'prop.mausoleum', true);
      else if (roll < 0.03 && level) deco(c, 'prop.statue', true);
      else if (roll < 0.05 && level) deco(c, 'prop.pillar-base', true);
      else if (roll < 0.065 && level) deco(c, 'prop.banner', true);
      else if (roll < 0.075 && level) deco(c, 'prop.lamppost', true);
      else if (roll < 0.095) deco(c, 'prop.rock');
      else if (roll < 0.11 && level) deco(c, 'prop.tomb', true);
      else if (roll < 0.12) deco(c, 'prop.barrel');
      else if (roll < 0.13) deco(c, 'prop.bones');
    }
  }

  // The road's end: a last milestone and a signpost before the wall.
  const last = COLS - 10;
  deco(last - 4, 'prop.milestone');
  entities.push({
    kind: 'sign',
    ...on(last),
    sprite: 'prop.signpost',
    name: 'The end of the road',
    verb: 'Read',
    lines: ['The end of the road. Beyond the wall there is no land, and no one left to have named it.'],
  });
  // Where the maps used to end (T-138).
  entities.push({
    kind: 'sign',
    ...on(5108),
    sprite: 'prop.signpost',
    name: 'The edge of the maps',
    verb: 'Read',
    lines: ['The old road stopped here. Someone has walked it on.', 'Five lands past this post, and one thing in each that was never given a grave. They only get worse.'],
  });

  // Foes. First the rare-boss sites, on wide level ground, then ordinary foes in slots one biome's spacing wide, so
  // the land grows busier eastward. Nothing near the gate, a biome's border (its title) or another foe.
  const BORDER_GAP = 10;
  const levelAt = (c: number, reach: number): boolean => {
    for (let k = -reach; k <= reach; k++) if (top[c + k] !== top[c] || g.at(c + k, top[c] - 1) !== '.') return false;
    return true;
  };
  const nearBorder = (c: number) => BIOMES.some((b, i) => i > 0 && Math.abs(c - (b.from + 2)) <= BORDER_GAP);
  const foeAt = (c: number, foe: string): EntityDef => ({
    kind: 'foe',
    foe,
    x: px(c),
    y: feet(top[c] - (foe === 'imp' ? FLIER_LIFT : 0)),
  });
  const sites: number[] = [];
  const hunts: { label: string; x: number }[] = ARENAS.map((a) => ({ label: HORRORS[a.foe as keyof typeof HORRORS].name.replace(/^THE /, ''), x: px(a.col) }));
  for (const s of BOSS_SITES) {
    const i = BIOMES.findIndex((b) => b.id === s.biome);
    const from = BIOMES[i].from;
    const to = (BIOMES[i + 1]?.from ?? COLS - 16) - 1;
    const want = Math.round(from + (to - from) * s.at);
    // Search outward from the wanted column for ground level enough for a big foe.
    for (let d = 0; d < 120; d++) {
      const c = want + (d % 2 ? -1 : 1) * Math.ceil(d / 2);
      if (c < from + 16 || c > to - 16 || nearBorder(c)) continue;
      if (!levelAt(c, 2) || inRuin(c, 25) || sites.some((x) => Math.abs(x - c) < 24)) continue;
      sites.push(c);
      const hunt=DREAD_SITES.find(h=>h.foe===s.foe);
      if(hunt) hunts.push({label:DREADS[hunt.foe].name.replace(/^THE /,''),x:px(c)});
      entities.push(foeAt(c, s.foe));
      break;
    }
  }
  const foes: number[] = [];
  for (let c0 = FOE_FROM; c0 < COLS - 16; ) {
    const b = biomeAt(c0);
    const span = b.every;
    const start = Math.floor(rand01(WORLD_SEED, c0, 1, SALT.foe) * span);
    for (let k = 0; k < span; k++) {
      const c = c0 + ((start + k) % span);
      if (c >= COLS - 16 || nearBorder(c) || !levelAt(c, 1) || inRuin(c, 8)) continue;
      if (foes.length && c - foes[foes.length - 1] < FOE_GAP) continue;
      if (sites.some((x) => Math.abs(x - c) < SITE_CLEAR) || fires.some((f) => Math.abs(f.col - c) < 14) || byWay(c, 12)) continue;
      const here = biomeAt(c);
      const kinds = here.foes;
      foes.push(c);
      entities.push(foeAt(c, kinds[hash32(WORLD_SEED, c, 2, SALT.foe) % kinds.length]));
      break;
    }
    c0 += span;
  }

  // The road home, and each biome's name as it is entered.
  entities.push(
    { kind: 'door', ...on(4), sprite: 'prop.signpost', to: { area: 'kingdom', spawn: 'east' }, verb: 'Walk', name: 'The road to Feilheim' },
    { kind: 'decor', ...on(9), sprite: 'prop.milestone' },
  );
  for (const [i, b] of BIOMES.entries()) {
    const end = (BIOMES[i + 1]?.from ?? COLS) - 1;
    entities.push({ kind: 'trigger', x: px(b.from + 2), y: feet(top[b.from + 2]), title: b.name, subtitle: b.subtitle, box: [b.from + (i ? 0 : 6), 0, end, ROWS - 1] });
  }

  return {
    id: 'wilds',
    name: 'The Wildlands',
    subtitle: 'East of Feilheim',
    cols: COLS,
    rows: ROWS,
    tiles: g.toRows(),
    outdoor: true,
    theme: 'kingdom',
    editable: true,
    entities,
    spawns: { west: px(7), ...Object.fromEntries([...fires, ...ways].map((f) => [f.id, px(f.col - 2)])), ...Object.fromEntries(Object.entries(doors).map(([k, [c]]) => [k, px(c)])) },
    spawnRows: { ...Object.fromEntries(Object.entries(doors).map(([k, [, r]]) => [k, r])), west: top[7] - 2, ...Object.fromEntries([...fires, ...ways].map((f) => [f.id, top[f.col - 2] - 2])) },
    skyRow: WILDS_SURFACE,
    horizon: top,
    biomes,
    landmarks: [
      { label: 'Gate', x: px(4) },
      ...BIOMES.slice(1).map((b) => ({ label: b.name.replace(/^The /, ''), x: px(b.from) })),
      ...hunts,
      // The delves' mouths (T-142). Where they come out again, and what has no mouth, is for the wanderer to find.
      ...RUIN_SITES.filter((s) => s.ruin === 'mouth').map((s) => ({ label: delve(s.to!).name.replace(/^The /, ''), x: px(s.c0 + 5) })),
    ].sort((a,b)=>a.x-b.x),
  };
}
