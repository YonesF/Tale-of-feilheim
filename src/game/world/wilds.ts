/**
 * The Wildlands (T-069, D-053, D-054): the surface open world east of Feilheim, painted by the world painter from the
 * fixed seed, in the kingdom's own art (the theme `kingdom`: its ground, red grass and night sky), with biomes along
 * its length: the Feilheim Reach (graves and dead trees, as in the town), the Ashwood (a dense dead forest) and
 * Frostfell (snow over high ground). Under the grass lie soil, rock, caves and ore, to be dug and built on.
 *
 * Legend: '.' air, '#' the kingdom's ground (its top drawn with grass, or snow in Frostfell), 'r' rock, 'd' soil
 * pockets, 'u' 'i' 'v' ore, 'q' 'b' forage set into the ground (T-068), 'B' the stone walls at the world's ends,
 * 'w' ward stone at the bottom.
 *
 * Pure and deterministic, like the Undercroft: no Math.random, Date or the game's rng. A change to the land must bump
 * WILDS_VERSION and move the pin in tests/wilds.test.ts (saved edits of changed chunks are skipped).
 */
import { Grid, WORLD_SEED, fbm, hash32, rand01 } from './paint.ts';
import type { AreaDef, EntityDef } from './types.ts';

export const WILDS_COLS = 1280;
export const WILDS_ROWS = 112;
export const WILDS_VERSION = 1;
/** The ground's resting height: the sky's horizon sits on it (`AreaDef.skyRow`). */
export const WILDS_SURFACE = 40;

const COLS = WILDS_COLS;
const ROWS = WILDS_ROWS;
const T = 16;
const px = (c: number) => c * T + T / 2;
const feet = (r: number) => r * T;
const SALT = { hill: 31, mount: 32, soil: 33, cave: 34, vein: 35, forage: 36, decor: 37, pocket: 38 } as const;

/** The biomes from west to east, one letter each in `AreaDef.biomes`: where each starts, and how high its hills run. */
export const BIOMES = [
  { id: 'r', name: 'The Feilheim Reach', subtitle: 'The road east of the town', from: 0, hills: 3, mount: 0 },
  { id: 'f', name: 'The Ashwood', subtitle: 'Where the old trees died standing', from: 400, hills: 6, mount: 0 },
  { id: 's', name: 'Frostfell', subtitle: 'Snow on the high ground', from: 820, hills: 7, mount: 15 },
] as const;

/** The biome at column `c`. */
export function biomeAt(c: number): (typeof BIOMES)[number] {
  let b: (typeof BIOMES)[number] = BIOMES[0];
  for (const x of BIOMES) if (c >= x.from) b = x;
  return b;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** A biome's hill and mountain heights at `c`, blended over 48 columns at each border so the land never steps. */
function relief(c: number): { hills: number; mount: number } {
  let hills: number = BIOMES[0].hills;
  let mount: number = BIOMES[0].mount;
  for (let i = 1; i < BIOMES.length; i++) {
    const t = smooth(Math.max(0, Math.min(1, (c - BIOMES[i].from + 24) / 48)));
    hills += (BIOMES[i].hills - hills) * t;
    mount += (BIOMES[i].mount - mount) * t;
  }
  return { hills, mount };
}

/**
 * The ground's top row per column: rolling hills, mountains in Frostfell, flat by the gate. No step is more than two
 * rows, so the land is walked without a pick (the jump clears about two and three-quarter tiles).
 */
export function surface(): number[] {
  const h: number[] = [];
  for (let c = 0; c < COLS; c++) {
    const { hills, mount } = relief(c);
    const rise = (fbm(WORLD_SEED, SALT.hill, c, 0, 56, 1, 4) - 0.5) * 2 * hills;
    const peak = Math.max(0, fbm(WORLD_SEED, SALT.mount, c, 0, 90, 1, 3) - 0.42) * 2.4 * mount;
    // By the gate the road runs level, then the land wakes over 24 columns.
    const calm = smooth(Math.max(0, Math.min(1, (c - 12) / 24)));
    h.push(Math.round(WILDS_SURFACE - (rise + peak) * calm));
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

  // Ore in the rock: copper near, iron deeper, silver under Frostfell's mountains.
  const VEINS = [
    { ch: 'u', min: 12, max: 60, per: 3, len: 6, snow: false },
    { ch: 'i', min: 34, max: 70, per: 2, len: 5, snow: false },
    { ch: 'v', min: 40, max: 72, per: 2, len: 4, snow: true },
  ] as const;
  VEINS.forEach((v, vi) => {
    for (let cy = 0; cy < Math.ceil(ROWS / 32); cy++)
      for (let cx = 0; cx < COLS / 32; cx++)
        for (let n = 0; n < v.per; n++) {
          const h = hash32(WORLD_SEED, cx * 8 + n, cy, (SALT.vein * 10 + vi) * 1000);
          let c = cx * 32 + (h % 32);
          if (v.snow && biomeAt(c).id !== 's') continue;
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
    const b = biomeAt(c).id;
    const h = hash32(WORLD_SEED, c, top[c], SALT.forage);
    const every = b === 'f' ? 6 : 11;
    if (h % every === 0 && g.at(c, top[c] - 1) === '.') g.set(c, top[c] - 1, b === 'f' || (b === 'r' && (h & 16)) ? 'q' : 'b');
  }
  for (let c = 2; c < COLS - 2; c++)
    for (let r = top[c] + 11; r < ROWS - 3; r++)
      if (g.at(c, r) === '.' && g.at(c, r + 1) === 'r' && g.at(c, r - 1) === '.' && hash32(WORLD_SEED, c, r, SALT.forage) % 23 === 0) g.set(c, r, 'b');

  // What stands on the land: graves and dead trees in the Reach, a dense dead wood in the Ashwood, rocks and the odd
  // dead tree in Frostfell. Decor only: it does not block, and it stands back from the gate.
  const entities: EntityDef[] = [];
  const on = (c: number) => ({ x: px(c), y: feet(top[c]) });
  for (let c = 26; c < COLS - 6; c++) {
    if (g.at(c, top[c] - 1) !== '.') continue;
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
    } else {
      if (roll < 0.05) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.rock' });
      else if (roll < 0.07) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.deadtree', back: true });
      else if (roll < 0.08 && level) entities.push({ kind: 'decor', ...on(c), sprite: 'prop.runestone', back: true });
    }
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
    spawns: { west: px(7) },
    spawnRows: { west: top[7] - 2 },
    skyRow: WILDS_SURFACE,
    horizon: top,
    biomes,
    landmarks: [
      { label: 'Gate', x: px(4) },
      ...BIOMES.slice(1).map((b) => ({ label: b.name.replace(/^The /, ''), x: px(b.from) })),
    ],
  };
}
