/**
 * The ruins of the East Road (T-142): where each stands, and what it puts in the Wildlands. Placing needs only the
 * lands' borders and the ground already spoken for, so the surface can be levelled under them before it is painted.
 * Pure and deterministic.
 */
import { GARRISON, ROAD_PAY, ROADSIDE, RUINS, payAt, type Ruin } from '../data/roadside.ts';
import { delve, OPEN_DELVES, SECRET_DOORS, type DelveId } from '../data/delves.ts';
import { hash32, WORLD_SEED, type Grid } from './paint.ts';
import { lay } from './stamps.ts';
import type { EntityDef } from './types.ts';

const T = 16;
/** Level ground kept either side of a ruin, the slope beyond it, and the least open road between two (columns). */
export const RUIN_EDGE = 2;
export const RUIN_EASE = 12;
const APART = 2 * (RUIN_EDGE + RUIN_EASE);

export interface RuinSite {
  ruin: Ruin;
  biome: string;
  /** Its land's number, west to east from 0. */
  land: number;
  c0: number;
  c1: number;
  /** The n-th of its kind on the road. */
  n: number;
  to?: DelveId;
}

/** Spreads each land's ruins over it, west to east, around the columns already taken (pairs, inclusive). */
export function siteRuins(lands: readonly { id: string; from: number }[], end: number, taken: readonly (readonly [number, number])[]): RuinSite[] {
  const out: RuinSite[] = [];
  const seen: Partial<Record<Ruin, number>> = {};
  let last = -APART;
  lands.forEach((land, i) => {
    const from = land.from + (i ? 18 : 48);
    const to = (lands[i + 1]?.from ?? end) - 18;
    const list = ROADSIDE[land.id] ?? [];
    const step = (to - from) / list.length;
    list.forEach((ruin, k) => {
      const w = RUINS[ruin].rows[0].length;
      let c = Math.round(from + step * k + (hash32(WORLD_SEED, i, k, 142) % Math.max(1, Math.floor(step * 0.3))));
      c = Math.max(c, last + APART);
      for (let hit = true; hit; ) {
        hit = false;
        for (const [a, b] of taken) if (c - RUIN_EDGE - 4 <= b && c + w + RUIN_EDGE + 3 >= a) { c = b + RUIN_EDGE + 5; hit = true; }
      }
      if (c + w > to) throw new Error(`ruins: no room for the ${ruin} in ${land.id}`);
      const n = seen[ruin] ?? 0;
      seen[ruin] = n + 1;
      const door = ruin === 'mouth' || ruin === 'exit' ? OPEN_DELVES[n] : ruin === 'tomb' ? SECRET_DOORS.find((s) => s.tomb === n)?.to : undefined;
      out.push({ ruin, biome: land.id, land: i, c0: c, c1: c + w - 1, n, ...(door ? { to: door } : {}) });
      last = c + w;
    });
  });
  return out;
}

/** Sets a ruin into the land and returns what stands in it. `top` is the ground's row under it. */
export function raise(g: Grid, s: RuinSite, top: number): EntityDef[] {
  const piece = RUINS[s.ruin];
  const r0 = top - piece.ground;
  const things = lay(g, piece.rows, s.c0, r0);
  const { light, heavy } = GARRISON[s.biome];
  const id = `road-${s.biome}-${s.ruin}`;
  const out: EntityDef[] = [];
  let lights = 0;
  for (const p of things) {
    const at = { x: p.x, y: p.y };
    switch (p.what) {
      case 'c':
        out.push({ kind: 'chest', ...at, id, verb: 'Open', souls: payAt(ROAD_PAY.chest, s.land), glow: [26, 0.55] });
        break;
      case 'f':
      case 'F': {
        const foe = p.what === 'F' ? heavy : light[lights++ % light.length];
        out.push({ kind: 'foe', foe, x: p.x, y: p.y - (foe === 'imp' ? T : 0) });
        break;
      }
      case 'u':
        out.push({ kind: 'urn', ...at, sprite: 'prop.urn' });
        break;
      case 'T':
        out.push({ kind: 'torch', ...at });
        break;
      case 'A':
        out.push({ kind: 'blade', sprite: 'prop.blade', ...at, len: p.len, amp: 0.6, period: 2.5, offset: (p.c % 5) / 5 });
        break;
      case 'S':
        out.push({ kind: 'tablet', ...at, id: `ordeal-${s.biome}`, sprite: 'prop.runestone', name: 'A cursed stone', verb: 'Accept the ordeal', glow: [44, 0.8] });
        break;
      case 'D':
        out.push({ kind: 'door', ...at, id: `mouth.${s.to}`, sprite: 'delve.mouth', name: delve(s.to!).name, verb: 'Go down', to: { area: s.to!, spawn: 'entry' }, back: true, glow: [58, 0.85] });
        break;
      case 'X':
        out.push({ kind: 'door', ...at, id: `exit.${s.to}`, sprite: 'delve.mouth', name: delve(s.to!).name, verb: 'Go down', to: { area: s.to!, spawn: 'far' }, back: true, glow: [40, 0.6] });
        break;
    }
  }
  for (const [a, b, c, d] of 'back' in piece ? piece.back : [])
    out.unshift({ kind: 'decor', x: (s.c0 + (a + c + 1) / 2) * T, y: (r0 + d + 1) * T, sprite: 'ruin.back', back: true, box: [s.c0 + a, r0 + b, s.c0 + c, r0 + d] });
  // Behind the false stone of some tombs there is more than a chest.
  if (s.ruin === 'tomb' && s.to)
    out.push({ kind: 'door', x: (s.c0 + 12) * T + T / 2, y: (r0 + 8) * T, id: `secret.${s.to}`, sprite: 'delve.crack', name: 'A crack in the dark', verb: 'Squeeze through', to: { area: s.to, spawn: 'entry' }, glow: [34, 0.7] });
  if (s.ruin === 'ring')
    for (const c of [2, 8, 27, 33]) out.push({ kind: 'decor', x: (s.c0 + c) * T + T / 2, y: top * T, sprite: c % 3 ? 'prop.statue' : 'prop.pillar-base', back: true });
  return out;
}

/** Where a ruin's doors set you down: spawn name → [column, row to look down from]. */
export function doorSpawns(s: RuinSite, top: number): Record<string, [number, number]> {
  if (!s.to) return {};
  if (s.ruin === 'tomb') return { [`secret.${s.to}`]: [s.c0 + 13, top - 4] };
  return { [`${s.ruin}.${s.to}`]: [s.c0 + 5, top - 3] };
}
