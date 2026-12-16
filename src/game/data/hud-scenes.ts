/** Titles shared by the location plaque and the build-time panorama strip.
 * Row zero is also the fallback when entering an unnamed place. */
export const HUD_SCENES = [
  'The Awakening Grounds', 'Feilheim', 'The Forgotten Road', 'The Bonfire',
  'The Hall of Memories', 'The Ancient Library', 'The Guild Hall', 'The Hollow Crypt',
  'The Undercroft', 'The Old Well', 'The Old Mine', 'The Ember Order', 'The Seal',
  'The Wildlands', 'The Feilheim Reach', 'The Ashwood', 'Frostfell', 'The Barrow Moor',
  'The Bonefields', 'The Cinder Wastes', 'The Thornwood', 'The Hollow Crown',
  'Vesperfen', 'The Choir Loft', 'The Last Ferry',
  'The Sunlit Crossing', 'The Royal Gardens', 'The Silent Kingdom', "The Crown's Approach", 'The Sunlit Court',
  'The Skyquay', 'The Falling Field', 'The Orrery Court', 'The Drifting Isles', 'The Silent Archive',
  'The Open Roof', 'The Glass Deeps', 'The Zenith Dome',
  'The Sunken Shore', 'The Gallowmarch', 'The Glass Nave', 'The Pale Orchard', 'The Last Dark',
] as const;

export type HudScene = typeof HUD_SCENES[number];

export function hudSceneRow(name: string): number {
  return Math.max(0, HUD_SCENES.findIndex((scene) => scene === name));
}
