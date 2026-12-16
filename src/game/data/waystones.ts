/**
 * The waystones of the East Road (T-144): one to each land, a few steps past its border. Touch one and it stays awake
 * for good, and the map can bring you back to it from anywhere. It is no place to rest: it heals nothing, and a fall
 * still takes you to your last fire (T-142 made those few on purpose). Deep-frozen.
 */
import { deepFreeze } from './freeze.ts';

/** `WAY + biome` is the flag a woken stone leaves in the save. */
export const WAY = 'way.';
export const waySpawn = (biome: string): string => `way-${biome}`;

/** By biome letter, west to east: its name, its light, and what the map says of it. */
export const WAYSTONES = deepFreeze({
  r: { name: 'Reach Waystone', hue: '#f2b45c', about: 'The last stone raised by the town, and the first of thirteen.' },
  f: { name: 'Ashwood Waystone', hue: '#d98a4a', about: 'The trees have burned round it more than once.' },
  s: { name: 'Frostfell Waystone', hue: '#8fdcff', about: 'Snow never settles on it.' },
  m: { name: 'Moor Waystone', hue: '#8fe6a8', about: 'The wights walk round it, never past.' },
  b: { name: 'Bonefield Waystone', hue: '#efe0b4', about: 'Older than the bones.' },
  c: { name: 'Cinder Waystone', hue: '#ff7a3c', about: 'Warm to the hand, even where nothing burns.' },
  t: { name: 'Thornwood Waystone', hue: '#e0588f', about: 'The briars have grown up to it and stopped.' },
  h: { name: 'Crown Waystone', hue: '#c8a0ff', about: 'It stood at the old city’s gate. The gate is gone.' },
  d: { name: 'Shore Waystone', hue: '#58f0d8', about: 'The tide leaves a dry ring about it.' },
  g: { name: 'Gallowmarch Waystone', hue: '#ff8a4a', about: 'Nobody was ever hanged within sight of it.' },
  n: { name: 'Nave Waystone', hue: '#d58bff', about: 'It hums one note under the hymn.' },
  a: { name: 'Orchard Waystone', hue: '#ff9ab4', about: 'Petals fall up, close to it.' },
  e: { name: 'The Last Waystone', hue: '#ffd98a', about: 'Someone came this far, and meant to come back.' },
} as const);
export type Land = keyof typeof WAYSTONES;
export const LANDS = Object.keys(WAYSTONES) as Land[];
/** The land a stone's entity or spawn id names, or null. */
export function landOf(id: string | undefined): Land | null {
  const b = id?.startsWith('way-') ? id.slice(4) : '';
  return Object.hasOwn(WAYSTONES, b) ? (b as Land) : null;
}
