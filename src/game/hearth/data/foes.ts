/**
 * What walks where nobody remembers (T-176). A Hollow is what is left of a thing once everyone has forgotten it: ashen,
 * and with a light where its face was. Beasts live where the land remembers; keepers sit at the bottom of the strata.
 *
 * `way` is how a creature carries itself (game/foes.ts); everything else about it is here. Every blow is announced for
 * `tell` seconds and followed by `rest` seconds in which it stands open.
 */
import { still } from './still.ts';

export type Way = 'walk' | 'hop' | 'fly' | 'shoot' | 'charge' | 'lurk' | 'drop' | 'burst' | 'drift' | 'shy' | 'graze' | 'keeper';
export interface FoeKind {
  readonly id: string;
  readonly name: string;
  readonly says: string;
  readonly way: Way;
  readonly hp: number;
  /** Hearts a blow takes, before mode and guard. */
  readonly hurt: number;
  readonly speed: number;
  readonly tell: number;
  readonly rest: number;
  /** Body in px, and the reach of its blow. */
  readonly w: number;
  readonly h: number;
  readonly reach: number;
  /** Share of a push it feels; share of a blow turned away from the front. */
  readonly heft: number;
  readonly guard?: number;
  /** Where it is met: numbers of lands (1–8) and strata (9–14); 0 on the surface at night, 20 in a Blank Tide. */
  readonly at: readonly number[];
  readonly weight: number;
  readonly drops: ReadonlyArray<readonly [id: string, least: number, most: number, chance: number]>;
  readonly glints: readonly [number, number];
  /** Its light, as a glow. */
  readonly glow: string;
  /** Ember it takes with a touch. */
  readonly eats?: number;
  readonly shot?: 'shard' | 'spit' | 'glare' | 'spark' | 'note';
}
type Rest = Partial<Pick<FoeKind, 'guard' | 'eats' | 'shot' | 'heft' | 'weight'>>;
const f = (id: string, name: string, way: Way, says: string, n: readonly [hp: number, hurt: number, speed: number, tell: number, rest: number], body: readonly [w: number, h: number, reach: number], at: readonly number[], glints: readonly [number, number], glow: string, drops: FoeKind['drops'], r: Rest = {}): FoeKind =>
  ({ id, name, says, way, hp: n[0], hurt: n[1], speed: n[2], tell: n[3], rest: n[4], w: body[0], h: body[1], reach: body[2], heft: 1, weight: 1, at, drops, glints, glow, ...r });

export const FOES = still<FoeKind[]>([
  f('husk', 'Husk', 'walk', 'Somebody’s good coat, still going to work.', [26, 1, 34, 0.55, 0.8], [12, 24, 22], [0, 1, 2, 9, 20], [1, 4], '#ffb45e', [['soul-shard', 1, 1, 0.5], ['linen', 1, 1, 0.25], ['grave-ash', 1, 2, 0.4]]),
  f('smudge', 'Smudge', 'hop', 'A mark where something was rubbed out.', [14, 0.5, 58, 0.35, 0.6], [12, 10, 12], [0, 1, 7, 9, 10, 20], [1, 2], '#ffd98a', [['grave-ash', 1, 2, 0.6], ['soul-shard', 1, 1, 0.25], ['tallow', 1, 1, 0.3]], { weight: 1.3 }),
  f('palewing', 'Palewing', 'fly', 'It does not want you. It wants what you carry.', [18, 0.5, 62, 0.5, 0.9], [14, 12, 14], [0, 2, 3, 7, 11], [1, 3], '#fff1b8', [['cave-silk', 1, 2, 0.6], ['tallow', 1, 1, 0.25], ['dawn-plume', 1, 1, 0.03]], { eats: 7 }),
  f('bristle', 'Bristleback', 'charge', 'It lost the path to its own den. Now it is cross with paths.', [44, 1.5, 150, 0.7, 1.2], [24, 18, 24], [2, 5], [1, 4], '#ff9a4a', [['meat', 1, 3, 1], ['moor-hide', 1, 2, 0.9], ['tallow', 1, 2, 0.5]], { heft: 0.45, weight: 0.6 }),
  f('rimewalker', 'Rimewalker', 'shoot', 'Stood in the snow until it was mostly snow.', [40, 1, 24, 0.7, 1.1], [13, 28, 150], [3], [3, 8], '#a9e6ff', [['soul-shard', 1, 2, 0.6], ['pale-hide', 1, 1, 0.5], ['snowbell', 1, 1, 0.3]], { shot: 'shard' }),
  f('drownling', 'Drownling', 'walk', 'It came up to ask the time.', [36, 1, 40, 0.5, 0.8], [13, 22, 22], [4, 10], [2, 7], '#7fe6b4', [['bog-ichor', 1, 2, 0.8], ['soul-shard', 1, 1, 0.35], ['salt', 1, 2, 0.3]]),
  f('carrion', 'Ribcrow', 'fly', 'There has been nothing to eat here for a thousand years. It is still hopeful.', [34, 1, 90, 0.55, 1], [18, 14, 18], [5, 8], [3, 8], '#ffb070', [['crow-feather', 1, 3, 1], ['bone', 1, 2, 0.6]], {}),
  f('shardling', 'Shardling', 'lurk', 'Not every crystal is.', [50, 1.5, 44, 0.45, 1], [20, 14, 20], [6, 11], [4, 10], '#7ff0ea', [['rough-moonpearl', 1, 1, 0.06], ['sand', 2, 4, 0.8], ['soul-shard', 1, 2, 0.6], ['radiant-ichor', 1, 1, 0.25]], { heft: 0.5, guard: 0.35 }),
  f('cinderhound', 'Cinderhound', 'charge', 'Good dog, once.', [48, 1.5, 172, 0.5, 0.9], [22, 15, 22], [8, 12], [4, 10], '#ff7a2e', [['tallow', 1, 2, 0.8], ['emberdust', 1, 1, 0.5], ['bone', 1, 1, 0.5]], { heft: 0.8 }),
  f('dangler', 'Dangler', 'drop', 'It has been holding on for a very long time.', [28, 1, 52, 0.4, 0.8], [16, 14, 16], [9, 10], [2, 5], '#c8f08a', [['cave-silk', 1, 3, 0.9], ['bog-ichor', 1, 1, 0.25]]),
  f('gazer', 'Gazer', 'shoot', 'It is only trying to work out who you are.', [46, 1.5, 30, 0.8, 1.2], [16, 16, 170], [11, 14], [5, 12], '#b9a4ff', [['radiant-ichor', 1, 1, 0.6], ['soul-shard', 1, 2, 0.6], ['gloom-ichor', 1, 1, 0.2]], { shot: 'glare', heft: 0.7 }),
  f('kilntick', 'Kiln tick', 'burst', 'Full to the brim, and running.', [30, 2, 74, 0.8, 0], [16, 14, 34], [8, 12], [3, 9], '#ff8a34', [['emberdust', 1, 2, 0.7], ['coal', 1, 3, 0.7], ['brimstone', 1, 2, 0.4]], { heft: 0.9 }),
  f('watchman', 'Quarter watchman', 'walk', 'All is well, it says. It has said so every hour since.', [96, 2, 36, 0.75, 1.1], [16, 30, 34], [13], [8, 18], '#ffd76a', [['gear', 1, 2, 0.6], ['iron-raw', 1, 3, 0.7], ['soul-shard', 1, 2, 0.6], ['spring', 1, 1, 0.3]], { heft: 0.4, guard: 0.6 }),
  f('turnkey', 'Turnkey', 'shoot', 'Wound up by somebody with small hands.', [60, 1.5, 46, 0.6, 1], [14, 16, 150], [13], [6, 14], '#8ef2d8', [['spring', 1, 1, 0.5], ['gear', 1, 2, 0.6]], { shot: 'spark' }),
  f('nobody', 'Nobody', 'drift', 'There is a person missing there.', [84, 2, 38, 0.7, 1.1], [14, 28, 24], [14, 20], [10, 22], '#c9b4ff', [['gloom-ichor', 1, 2, 0.8], ['gloom-silk', 1, 2, 0.6], ['memory-splinter', 1, 1, 0.2]], { heft: 0.6, eats: 10 }),
  f('snuffer', 'Snuffer', 'fly', 'It goes from lamp to lamp, very gently.', [30, 1, 70, 0.6, 1.1], [14, 16, 14], [20, 14], [2, 6], '#dfe6f2', [['memory-splinter', 1, 1, 0.08], ['tallow', 1, 2, 0.7], ['soul-shard', 1, 1, 0.5]], { eats: 14, weight: 0.8 }),
]);
/** Animals. They come back where the land remembers, once the Hearth is large enough. */
export const BEASTS = still<FoeKind[]>([
  f('hare', 'Hare', 'shy', 'Remembers every hole in the hill.', [8, 0, 120, 0, 0], [11, 9, 0], [1, 2, 7], [0, 0], '', [['meat', 1, 1, 1], ['moor-hide', 1, 1, 0.5]]),
  f('deer', 'Moor deer', 'shy', 'It looks at you as if you might be somebody.', [26, 0, 138, 0, 0], [24, 26, 0], [1, 2, 7], [0, 0], '', [['meat', 2, 3, 1], ['moor-hide', 2, 3, 1], ['tallow', 1, 2, 0.6]], { weight: 0.5 }),
  f('goose', 'Grey goose', 'graze', 'Do not make friends with it.', [12, 0.5, 40, 0.4, 0.8], [15, 15, 12], [1, 4, 7], [0, 0], '', [['meat', 1, 2, 1], ['crow-feather', 1, 3, 1]], { weight: 0.7 }),
  f('elk', 'Pale elk', 'shy', 'White as a page.', [46, 0, 120, 0, 0], [28, 32, 0], [3], [0, 0], '', [['meat', 2, 4, 1], ['pale-hide', 2, 3, 1], ['tallow', 1, 3, 0.7]]),
  f('toad', 'Bell toad', 'shy', 'One note, but a good one.', [8, 0, 70, 0, 0], [12, 9, 0], [4], [0, 0], '', [['bog-ichor', 1, 1, 0.7], ['meat', 1, 1, 0.3]]),
  f('dawnbird', 'Dawnbird', 'shy', 'Comes at first light, if there is any.', [6, 0, 100, 0, 0], [10, 10, 0], [1, 3, 5, 6, 7, 8], [0, 0], '#ffe2a0', [['dawn-plume', 1, 1, 1]], { weight: 0.16 }),
]);
/** The keepers. Each sits on something the land above has lost, and has forgotten what it was keeping it for. */
export interface KeeperKind extends FoeKind { readonly calls: string; readonly falls: string; readonly acts: readonly string[] }
const k = (kind: FoeKind, calls: string, falls: string, acts: readonly string[]): KeeperKind => ({ ...kind, calls, falls, acts });
export const KEEPERS = still<KeeperKind[]>([
  k(f('rootmother', 'The Rootmother', 'keeper', 'She held the hill up. Nobody told her it had been eaten.', [1150, 1.5, 40, 0.9, 1.4], [44, 40, 56], [9], [120, 160], '#c8f08a', [['root-heart', 1, 1, 1], ['cave-silk', 6, 10, 1], ['seed-rememberance', 1, 2, 1], ['memory-splinter', 1, 2, 1], ['heartglass', 1, 1, 1]], { heft: 0 }),
    'Something under the floor turns over in its sleep.', 'She lets go. The hill stays up.', ['roots', 'brood', 'lunge']),
  k(f('drowned', 'The Drowned Ringer', 'keeper', 'Rang the flood bell until the water reached the rope. Then he rang it from below.', [1700, 1.5, 46, 0.9, 1.4], [34, 46, 60], [10], [200, 280], '#7fe6d8', [['cistern-pearl', 1, 1, 1], ['bog-ichor', 5, 9, 1], ['silver-raw', 8, 14, 1], ['memory-splinter', 2, 3, 1], ['heartglass', 1, 1, 1]], { heft: 0 }),
    'A bell, a long way down, and a little out of time.', 'He puts the rope down. It is quite quiet.', ['toll', 'wave', 'swing']),
  k(f('lampeye', 'The Lamp-Eyed', 'keeper', 'It was the only one who saw. So it kept looking.', [2400, 2, 70, 0.85, 1.3], [44, 36, 52], [11], [320, 420], '#ffd98a', [['lantern-eye', 1, 1, 1], ['radiant-ichor', 4, 7, 1], ['silver-bar', 6, 10, 1], ['memory-splinter', 2, 4, 1], ['heartglass', 1, 1, 1]], { heft: 0 }),
    'Every lamp in the hollow turns to look at you.', 'It closes, one lid at a time.', ['glare', 'motes', 'dive']),
  k(f('stoker', 'The Last Stoker', 'keeper', 'The order was to keep the fire in. Nobody came back to change it.', [3400, 2, 38, 1, 1.5], [42, 50, 64], [12], [480, 640], '#ff8a34', [['kiln-heart', 1, 1, 1], ['ember-bar', 6, 10, 1], ['emberdust', 8, 14, 1], ['memory-splinter', 3, 4, 1], ['heartglass', 1, 1, 1]], { heft: 0 }),
    'The furnace draws breath.', 'He lets the fire go out. He had wanted to for years.', ['shovel', 'coals', 'stamp']),
  k(f('warden', 'The Quarter Warden', 'keeper', 'Has the keys to forty houses, and nobody to let in.', [4600, 2.5, 54, 0.8, 1.2], [32, 52, 66], [13], [700, 900], '#ffd76a', [['quarter-seal', 1, 1, 1], ['gatesteel-bar', 5, 8, 1], ['gear', 5, 9, 1], ['memory-splinter', 3, 5, 1], ['heartglass', 1, 1, 1]], { heft: 0, guard: 0.3 }),
    'Somewhere a clock that has not run for an age strikes one.', 'All is well, says the Warden, and for once it is.', ['sweep', 'keys', 'step']),
  k(f('nameless', 'The Nameless', 'keeper', 'It was the first to be forgotten, and the first to forget.', [7000, 2.5, 60, 0.85, 1.2], [30, 56, 64], [14], [1200, 1600], '#e8dcff', [['nameless-mask', 1, 1, 1], ['the-long-forgetting', 1, 1, 1], ['star-raw', 6, 10, 1], ['memory-splinter', 6, 8, 1], ['heartglass', 2, 2, 1]], { heft: 0 }),
    '…', 'It takes the name you give it, and holds it for a while, and smiles.', ['erase', 'masks', 'hush', 'step']),
]);
export const foeOf = (id: string): FoeKind => FOES.find((q) => q.id === id) ?? BEASTS.find((q) => q.id === id) ?? KEEPERS.find((q) => q.id === id)!;
export const keeperOf = (id: string): KeeperKind => KEEPERS.find((q) => q.id === id)!;
/** Which pictures a creature has, in the order they lie on the sheet. */
export const POSES = still({ idle: [0, 4], move: [4, 6], tell: [10, 2], hit: [12, 2], hurt: [14, 1], die: [15, 2] } as Record<'idle' | 'move' | 'tell' | 'hit' | 'hurt' | 'die', readonly [number, number]>);
export const POSE_COUNT = 17;
