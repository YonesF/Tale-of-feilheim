/**
 * The original four tier-four abilities (T-077, D-058; spec in docs/design/SKILL_TREE.md §4): Iron Gyre (Blade),
 * Lingering Shade (Wind), Kindling Pillar (Ember) and Warding Bell (Bulwark). They sit at tier 4 of their branch, are
 * learned for 2 points and go in either slot. Their own table, apart from the class skills' (`SKILLS` in skills.ts,
 * pinned at four), plus the four PixelFX casts from casts.ts.
 *
 * Every act reads as a wind-up, a release, a freeze on contact and a recovery. Damage is an integer; Kindled Will adds
 * to every hit here but the shade's, which is blade damage; a boss takes at most `TREE_RULES.bossHitCap` a hit and is
 * never thrown, launched or stunned. Boxes are the painted frames' opaque bounds (R-C3), pinned against the art in
 * tests/abilities.test.ts. Node-safe and deep-frozen. Ids are saved (`character.tree`), so never rename one.
 */
import { deepFreeze } from './freeze.ts';
import { SKILLS, type SkillId } from './skills.ts';

import { CASTS, type CastId } from './casts.ts';

export type AbilityId = CastId | 'iron-gyre' | 'lingering-shade' | 'kindling-pillar' | 'warding-bell';
/** Anything a slot can hold: a class skill (a root) or one of the new abilities. */
export type ActionId = SkillId | AbilityId;

/** The slots (spec §3): what each holds when the tree is empty is the class skill and nothing. */
export const SLOT_RULES = deepFreeze({
  /** A press of a slot while another ability is in flight is kept this long (s). */
  buffer: 0.12,
  /** Slots there are. */
  count: 2,
});

/** Blade: a spinning ring of steel that strikes twice around you. */
export const IRON_GYRE = deepFreeze({
  name: 'Iron Gyre',
  short: 'Gyre',
  /** Seconds from a cast until it can be used again (s). */
  cooldown: 7,
  /** Planted, the steel drawn back low behind you (s). */
  windup: 0.14,
  /** The spin runs until this time (s). */
  activeEnd: 0.5,
  /** The cast ends (s). */
  doneAt: 0.62,
  /** The two pulses: each strikes every foe in the ring once (s). */
  pulses: [0.16, 0.34] as number[],
  /** Each pulse's damage before Kindled Will (HP). */
  damage: 1,
  /** The second pulse throws non-bosses outward (px/s), which Exposes them. */
  throwVx: 140,
  /** The freeze when a pulse lands (s). */
  hitstop: 0.04,
  /** The shake when a pulse lands (amount). */
  shake: 0.15,
  /** Run speed while spinning, as a share of the run (ratio). Planted in the wind-up. */
  spinRun: 0.45,
  /** Run speed in the recovery (ratio). */
  recoveryRun: 0.2,
  /** In the air, the fall is held to this while spinning (px/s). */
  fallCap: 120,
  /** A dash cancels it from the first pulse on (s). */
  dashFrom: 0.16,
  /** When the frames change: f0 until the spin, f1 until `f2At`, f2 until `f3At`, f3 until `goneAt` (s). */
  frames: { f2At: 0.26, f3At: 0.42, goneAt: 0.56 },
  /** The frames are 60 × 30, centred on the body's centre (px). */
  sprite: { w: 60, h: 30 },
  /**
   * The ring's reach, relative to the body's centre (px): exactly the opaque bounds of frame 2 as painted, the full
   * ring (R-C3). It also strikes urns, the cracked wall and barricades.
   */
  box: { left: -28, top: -12, w: 56, h: 24 },
  /** A light disc while it spins (px, strength). */
  light: { r: 24, s: 0.5 },
  /** Steel sparks per cast, half on each landed pulse (particles). */
  sparks: 6,
});

/** Wind: a shade stays where you stood and repeats your swings. */
export const LINGERING_SHADE = deepFreeze({
  name: 'Lingering Shade',
  short: 'Shade',
  cooldown: 8,
  /** The wanderer flickers teal; the shade appears where you stood at its end (s). */
  windup: 0.1,
  /** The cast ends after a short recovery (s). */
  doneAt: 0.22,
  /** Run speed while casting, as a share of the run (ratio). */
  castRun: 0.35,
  /** The shade lasts this long, or `swings` mirrored swings, whichever comes first (s). */
  life: 3,
  swings: 4,
  /** Each blade swing you start is repeated by the shade this much later (s). */
  delay: 0.06,
  /** The shade's body is drawn at this alpha, then dissolves in three steps over `fade` (ratio, s). */
  alpha: 0.6,
  fade: 0.18,
  /** Its arrival tear shows this long, then the wisps loop at `frameRate` (s, fps). */
  arrival: 0.12,
  frameRate: 8,
  /** The frames are 22 × 26, standing on the shade's feet (px). */
  sprite: { w: 22, h: 26 },
  /** The freeze when a mirrored swing lands (s). */
  hitstop: 0.04,
  /** Teal sparks per landed mirrored swing (particles). */
  sparks: 4,
});

/** Ember: a pillar of fire erupts from the floor ahead. */
export const KINDLING_PILLAR = deepFreeze({
  name: 'Kindling Pillar',
  short: 'Pillar',
  cooldown: 6,
  /** Planted while the flame is called (s); then you are free. The target marker shows from the cast. */
  windup: 0.16,
  /** The pillar erupts, strikes until `activeEnd`, and is gone at `goneAt` (s from the cast). */
  eruptAt: 0.32,
  activeEnd: 0.56,
  goneAt: 0.66,
  /** f1 until this, f2 until `f3At`, then f3 (s from the cast). */
  frames: { f2At: 0.4, f3At: 0.54 },
  /** Its centre this far ahead of yours, or at the face of a wall closer than that (px). */
  reach: 64,
  /** It stands on the first floor within this far below your feet (px); none, it stands at your feet's height. */
  floorDrop: 48,
  /** It may also stand on a step up to this far above your feet (px). */
  floorRise: 16,
  /** Damage before Kindled Will (HP); each foe once. */
  damage: 2,
  /** Non-bosses are launched (px/s), which Exposes them; the throw is away from the pillar's centre. */
  launchVy: 200,
  launchVx: 40,
  /** The hit box, standing on the floor (px): exactly the painted column of its active frames (R-C3). */
  box: { w: 18, h: 56 },
  /** The frames are 20 × 56, standing on the floor, centred on the pillar (px). */
  sprite: { w: 20, h: 56 },
  /** The freeze and shake when it lands on a foe (s, amount). */
  hitstop: 0.06,
  shake: 0.25,
  /** A light while it burns (px, strength). */
  light: { r: 32, s: 0.8 },
  /** Rising embers at the eruption (particles). */
  embers: 8,
});

/** Bulwark: a dome that turns every blow aside, then rings them back. */
export const WARDING_BELL = deepFreeze({
  name: 'Warding Bell',
  short: 'Bell',
  cooldown: 9,
  /** The shield comes up (s). */
  windup: 0.1,
  /** The hold ends with the ring (s). Planted: you can turn but not move. */
  holdEnd: 0.7,
  /** Pressing the bell's slot again from this time rings it early (s). */
  earlyAfter: 0.25,
  /** The recovery after the ring (s). */
  recovery: 0.18,
  /** Each blow turned aside adds a Toll, up to this (tolls). */
  tollMax: 2,
  /** A blow within this of the last one turned is the same blow: turned aside, no new Toll (s). */
  tollGap: 0.25,
  /** The freeze on a turned blow (s). */
  tollHitstop: 0.05,
  /** A blow of this much or more cracks the bell (today only the Guardian's slam and charge): you take `crackDamage`, it ends unrung (HP). */
  crackAt: 2,
  crackDamage: 1,
  /** The ring: a box this size centred on your feet, its damage 1 + Toll + Kindled Will (px, HP). */
  ring: { w: 72, h: 16 },
  damage: 1,
  /** Non-bosses the ring strikes are stunned this long (s). */
  stun: 0.8,
  /** A ring with at least this many Tolls grants a ward heart (tolls). */
  wardAt: 1,
  /** The toll flash shows this long per turned blow and at the ring (s). */
  flash: 0.1,
  /** The dome is 40 × 36 and the knell 72 × 16, both standing on your feet, centred (px). */
  sprite: { w: 40, h: 36 },
  knell: { w: 72, h: 16, show: 0.22, f1At: 0.08 },
  /** The freeze and shake of the ring (s, amount). */
  hitstop: 0.08,
  shake: 0.3,
  /** Ward sparks at the ring (particles). */
  sparks: 8,
});

/** All tier-four abilities by id. */
export const ABILITIES = Object.freeze({
  'iron-gyre': IRON_GYRE,
  'lingering-shade': LINGERING_SHADE,
  'kindling-pillar': KINDLING_PILLAR,
  'warding-bell': WARDING_BELL,
  ...CASTS,
});

/** Whether an id names a learned ability. */
export function isAbilityId(id: string): id is AbilityId {
  return id in ABILITIES;
}

/** A slot's skill or ability by id: its name and short name, from whichever table holds it. */
export function actionInfo(id: ActionId): { name: string; short: string } {
  return isAbilityId(id) ? ABILITIES[id] : SKILLS[id];
}
