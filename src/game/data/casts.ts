import { deepFreeze } from './freeze.ts';

// The pixel tracks and the combat clock use the same frame indices (30 fps).
// Dimensions in native pixels. Cooldowns and stun in seconds, pull in px/s.
export const CASTS = deepFreeze({
  'rift-cross': {
    name: 'Rift Cross',
    short: 'Rift',
    cooldown: 5,
    damage: 1,
    offset: 24,
    w: 34,
    h: 32,
    last: 11,
    second: 9,
  },
  'gale-snare': {
    name: 'Gale Snare',
    short: 'Gale',
    cooldown: 6,
    damage: 1,
    offset: 34,
    w: 48,
    h: 36,
    last: 11,
    pull: 180,
  },
  'ash-comet': {
    name: 'Ash Comet',
    short: 'Comet',
    cooldown: 7,
    damage: 2,
    offset: 8,
    w: 20,
    h: 16,
    last: 13,
    travel: 78,
  },
  frostwake: { name: 'Frostwake', short: 'Frost', cooldown: 8, damage: 1, offset: 0, w: 76, h: 24, last: 11, stun: 1 },
  crownfall: { name: 'Crownfall', short: 'Crown', cooldown: 7, damage: 2, offset: 36, w: 30, h: 42, first: 8, last: 11, bonus: 1 },
  'echo-wing': { name: 'Echo Wing', short: 'Echo', cooldown: 6, damage: 1, offset: 8, w: 24, h: 24, second: 10, last: 14, travel: 56 },
  'pyre-heart': { name: 'Pyre Heart', short: 'Pyre', cooldown: 8, damage: 1, offset: 0, w: 84, h: 30, second: 10, last: 12, core: 36 },
  'star-aegis': { name: 'Star Aegis', short: 'Star', cooldown: 9, damage: 2, offset: 0, w: 68, h: 32, last: 10, push: 220 },
});
export type CastId = keyof typeof CASTS;
export const isCast = (id: string): id is CastId => Object.hasOwn(CASTS, id);
export const TRACK = deepFreeze({
  ids: [
    'rising-arc',
    'phantom-step',
    'ember-bolt',
    'shield-bash',
    'iron-gyre',
    'lingering-shade',
    'kindling-pillar',
    'warding-bell',
    ...Object.keys(CASTS),
  ],
  width: 96,
  height: 64,
  feet: 48,
  frames: 16,
  fps: 30,
  release: 4,
  hitstop: 0.045,
  shake: 0.15,
});
export const castFrame = (t: number) => Math.min(TRACK.frames - 1, Math.floor(t * TRACK.fps + 1e-6));
export function castOffset(id: CastId, frame: number) {
  if (id === 'echo-wing') {
    const wing = CASTS[id];
    const peak = wing.second - 1;
    const progress = 1 - Math.abs(frame - peak) / (peak - TRACK.release);
    return wing.offset + Math.round(wing.travel * Math.max(0, progress));
  }
  const comet = CASTS['ash-comet'];
  const u = Math.max(0, Math.min(1, (frame - TRACK.release) / (comet.last - TRACK.release)));
  return CASTS[id].offset + (id === 'ash-comet' ? Math.round(comet.travel * u) : 0);
}
