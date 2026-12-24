/** The numbers of the Hearthwild that belong to no single table (T-176). Seconds, tiles, hearts and glints. */
import { still } from './still.ts';

export const DAY = still({
  /** Seconds in a day, and where in it (0–1) things begin. A day starts at first light. */
  long: 720,
  morning: 0.06,
  dusk: 0.6,
  /** The lost are on the road, from here until they go home. */
  open: 0.655,
  home: 0.92,
  night: 0.68,
  /** The lost go home; first light. */
  late: 0.96,
  /** Minutes on the clock at the start of a day. */
  clock: 6 * 60,
});
export const EMBER = still({
  full: 100,
  /** Lost a second in the Forgetting, by day. */
  drain: 0.36,
  night: 1.45,
  /** More for every step of danger beyond the first. */
  danger: 0.11,
  /** Beside a lamp (light of 7 or more) it lasts longer. */
  lamp: 0.5,
  refill: 34,
  /** Hearts lost, and how often, once it is out. */
  cold: 0.5,
  every: 5,
  /** Below this share it warns. */
  low: 0.25,
});
export const PLAYER = still({
  hearts: 5,
  most: 14,
  bag: 40,
  hot: 10,
  reach: 5.5,
  /** Hearts mended a minute, resting in the light and out of it. */
  mend: 3,
  mendOut: 0,
  climb: 78,
  /** Falls longer than this many tiles hurt: a heart for every so many more. */
  fall: 13,
  fallPer: 4,
  breath: 14,
  drown: 1.5,
  swim: 0.62,
  /** The hearts one wakes with after being lost. */
  wake: 0.6,
  pull: 46,
  /** A push off a wall, as a share of a jump. */
  kick: 0.9,
  bare: 0.55,
});
export const DIG = still({ hit: 0.24, weak: 0.15, regrow: 0.35 });
/**
 * The Hearth, by level: how far its light goes, what it wants before it grows to that level, how many neighbours, and what
 * it opens. It is fed bit by bit, and its light grows with every bit (`HEARTH_GROWS`), so the first one starts small.
 */
export interface HearthLevel { readonly reach: number; readonly needs: ReadonlyArray<readonly [string, number]>; readonly folk: number; readonly says: string; readonly opens: string; /** What begins with it: a picture and a few words each. */ readonly news: ReadonlyArray<readonly [string, string]> }
export const HEARTH = still<HearthLevel[]>([
  { reach: 9, needs: [], folk: 0, says: 'One ember in a ring of stones.', opens: 'The land remembers grass.', news: [] },
  { reach: 32, needs: [['wood', 12], ['stone', 10]], folk: 0, says: 'A proper hearth, with a mantel.', opens: 'You can make things now, and build.', news: [['workbench', 'Make things'], ['cottage', 'Build a house'], ['timber-torch', 'Night will come']] },
  { reach: 42, needs: [['copper-bar', 4], ['clay', 6]], folk: 0, says: 'A chimney. Smoke, seen from the next hill.', opens: 'The lost can see it from the road. Animals come back.', news: [['market', 'Sell to the lost by night'], ['coop', 'Animals come back'], ['soul-shard', 'Something dark has seen you']] },
  { reach: 53, needs: [['iron-bar', 6], ['glass', 6]], folk: 1, says: 'Four lamps, one for each quarter.', opens: 'The caravan finds you. A second offering each day.', news: [['coin-purse', 'A caravan, every fourth day'], ['windwheel', 'Machines turn in the light']] },
  { reach: 66, needs: [['silver-bar', 12], ['memory-splinter', 4]], folk: 3, says: 'It burns with two colours now.', opens: 'Neighbours work faster. The glaive of the moon.', news: [['timber-bed', 'Neighbours work faster'], ['silver-bar', 'New arms at the anvil']] },
  { reach: 80, needs: [['ember-bar', 14], ['cut-ruby', 2]], folk: 5, says: 'You can hear it breathe.', opens: 'The ground gives back twice the ore.', news: [['copper-raw', 'Twice the ore grows back']] },
  { reach: 96, needs: [['gilded-bar', 14], ['crimson-raw', 8]], folk: 7, says: 'It throws the shadows of people who are not there yet.', opens: 'Star iron can be worked into arms.', news: [['star-bar', 'Star iron takes a shape']] },
  { reach: 116, needs: [['gatesteel-bar', 14], ['obsidian-raw', 8]], folk: 9, says: 'Nothing casts a shadow near it.', opens: 'The greatblade of the Gate. The Quiet hears you.', news: [['gatesteel-bar', 'The greatblade of the Gate'], ['nameless-mask', 'The Quiet hears you']] },
  { reach: 150, needs: [['nameless-mask', 1], ['star-bar', 4]], folk: 10, says: 'It has a name. So does everything it can see.', opens: 'The land is whole.', news: [] },
]);
/** Of the way to its next size, how much the light goes while the Hearth is being fed. The rest comes when it grows. */
export const HEARTH_GROWS = 0.55;
export const WAY = still({ reach: 17, more: 5, moreAt: 3 });
/** Kindling an offering must hold to work, and what every further step takes. */
export const OFFER = still({ least: 20, step: 45, most: 5 });
export const STALL = still({
  /** Guests on a first night, a second between two of them, and how long one stays. */
  guests: 4,
  perLevel: 1.1,
  every: 26,
  /** Prices, as a share of what a thing is worth. */
  low: 0.4,
  high: 3,
  /** They think a thing fair up to this share, dear up to that, and walk away beyond. */
  fair: 1.12,
  dear: 1.42,
  want: 1.45,
  glut: 0.7,
  /** Sales before anything is out of favour in a new world. */
  learnt: 8,
  /** You at the counter: a tenth more. */
  served: 0.1,
  /** What unattended counters take. */
  alone: 1,
  sellDirect: 0.5,
});
/** `lesson`: how much of the first Tide comes in a new world, where nobody has seen one yet. */
export const TIDE = still({ first: 5, lesson: 0.5, every: [5, 7], waves: 3, base: 4, perDay: 0.32, most: 22, dim: 0.7, thief: 0.08, long: { waves: 4, more: 1.1, most: 24, tough: 1.25, pay: 2 } });
export const CROPS_AT = still({ stages: 4, dry: 0.65, wet: 1, compost: 1.25 });
export const PEOPLE_AT = still({ needComfort: 3, gift: 3 });
export const MODES = still({
  gentle: { name: 'Gentle', says: 'The ember lasts longer, foes hit softly, and nothing is lost when you fall.', drain: 0.6, hurt: 0.5, foes: 0.75, drop: false, tide: 0.7 },
  steady: { name: 'Steady', says: 'As it was meant. When you fall, what you gathered waits where you fell.', drain: 1, hurt: 1, foes: 1, drop: true, tide: 1 },
  grim: { name: 'Grim', says: 'The Forgetting is hungry. Tides come sooner and hit harder; everyone pays more.', drain: 1.35, hurt: 1.5, foes: 1.35, drop: true, tide: 1.35 },
} as Record<'gentle' | 'steady' | 'grim', { name: string; says: string; drain: number; hurt: number; foes: number; drop: boolean; tide: number }>);
export type Mode = keyof typeof MODES;
/** How the kinds of arms behave: seconds a swing, reach and height of the stroke in px, damage and push. */
export interface Swing { readonly time: number; readonly reach: number; readonly high: number; readonly might: number; readonly push: number; readonly crowd?: boolean; readonly shoots?: 'arrow' | 'bolt' | 'spark' | 'orb'; readonly spends?: number; readonly says: string }
export const ARMS = still<Record<string, Swing>>({
  sword: { time: 0.3, reach: 26, high: 24, might: 1, push: 1, says: 'Even in every way.' },
  dagger: { time: 0.19, reach: 18, high: 18, might: 0.62, push: 0.4, says: 'Very quick. Twice as deep from behind.' },
  rapier: { time: 0.25, reach: 34, high: 10, might: 0.86, push: 0.6, says: 'A long straight thrust.' },
  spear: { time: 0.38, reach: 42, high: 12, might: 1.05, push: 1.1, says: 'Reaches two paces, and through more than one.', crowd: true },
  greatsword: { time: 0.52, reach: 36, high: 34, might: 1.75, push: 1.8, says: 'Slow and wide.', crowd: true },
  warhammer: { time: 0.6, reach: 28, high: 30, might: 1.15, push: 2.8, says: 'Stuns what it does not flatten.', crowd: true },
  mace: { time: 0.48, reach: 26, high: 26, might: 1.45, push: 2, says: 'Breaks a guard.' },
  flail: { time: 0.44, reach: 34, high: 32, might: 1.2, push: 1.3, says: 'Swings all the way round.', crowd: true },
  scythe: { time: 0.5, reach: 38, high: 30, might: 1.4, push: 1, says: 'Takes in everything before you, and gives back a little life for each.', crowd: true },
  sickle: { time: 0.23, reach: 20, high: 20, might: 0.72, push: 0.5, says: 'Quick. Cuts plants for twice the yield.' },
  halberd: { time: 0.55, reach: 46, high: 26, might: 1.6, push: 2, says: 'Keeps a crowd exactly there.', crowd: true },
  glaive: { time: 0.4, reach: 38, high: 28, might: 1.2, push: 1.1, says: 'A wide, quick sweep.', crowd: true },
  twinblades: { time: 0.2, reach: 24, high: 26, might: 0.74, push: 0.5, says: 'Never quite stops.' },
  bow: { time: 0.55, reach: 0, high: 0, might: 1.15, push: 0.8, shoots: 'arrow', says: 'Looses arrows. Keep some in the bag.' },
  crossbow: { time: 0.85, reach: 0, high: 0, might: 1, push: 1.4, shoots: 'bolt', says: 'Slow to wind; goes through what it hits.' },
  wand: { time: 0.3, reach: 0, high: 0, might: 0.8, push: 0.4, shoots: 'spark', spends: 1.2, says: 'Quick sparks, fed by your ember.' },
  staff: { time: 0.6, reach: 0, high: 0, might: 1.4, push: 1, shoots: 'orb', spends: 3, says: 'A heavy light that bursts, fed by your ember.' },
  tome: { time: 0.75, reach: 0, high: 0, might: 1.1, push: 0.8, shoots: 'orb', spends: 4, says: 'Three at once, fed by your ember.' },
  orb: { time: 0.42, reach: 0, high: 0, might: 1, push: 0.6, shoots: 'spark', spends: 2, says: 'Lights that find their own way, fed by your ember.' },
});
/** How the Hearth itself looks by its level: field stones, the bowl, the bowl between its stones, and whole. */
export const hearthStage = (level: number): number => (level >= 9 ? 3 : level >= 6 ? 2 : level >= 3 ? 1 : 0);
