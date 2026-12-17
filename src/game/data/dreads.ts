import { deepFreeze } from './freeze.ts';

// The sites are permanent. Like other road bosses, a fresh visit permits a rematch.
export const DREADS = deepFreeze({
  hart: {name:'THE HOLLOW HART', row:0, hp:32, damage:2, xp:85, tell:.86, rest:1.22, reach:129, width:42, height:39, color:'#fe954b', souls:22},
  rime: {name:'WIDOW OF RIME', row:1, hp:42, damage:2, xp:115, tell:.79, rest:1.12, reach:142, width:32, height:54, color:'#61ddff', souls:27},
  maw: {name:'THE BRIAR MAW', row:2, hp:54, damage:3, xp:175, tell:.72, rest:1.02, reach:151, width:44, height:51, color:'#fa5374', souls:32},
  seraph: {name:'THE EYELESS SUN', row:3, hp:70, damage:3, xp:230, tell:.67, rest:.94, reach:160, width:36, height:58, color:'#ffca4d', souls:38},
} as const);
export type DreadKind=keyof typeof DREADS;
export const DREAD_SITES=deepFreeze([
  {foe:'hart',biome:'f',at:.59}, {foe:'rime',biome:'s',at:.63},
  {foe:'maw',biome:'t',at:.53}, {foe:'seraph',biome:'h',at:.9},
] as const);
export const RITES=deepFreeze({
  // Visible and damaging extents measured from each floor mark.
  antler:[32,32], rush:[44,16], shard:[18,68], frost:[34,13],
  briar:[24,49], bite:[46,29], gaze:[20,73], halo:[40,17],
} as const);
export type Rite=keyof typeof RITES;
export const RITE_KEYS=Object.keys(RITES) as Rite[];
export const DREAD_TIMING=deepFreeze({active:.17,fade:.22,roar:.89,death:1.35,phaseSpeed:.88,leash:208,roam:150});

