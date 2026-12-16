/**
 * The Colosseum's cards (T-148): one is kept after every boss, they stack, and they are gone when the run is. Four are
 * dealt, one from each suit, so there is always something to hit harder with and something to live by. Deep-frozen.
 */
import { deepFreeze } from './freeze.ts';

export type Suit = 'might' | 'life' | 'haste' | 'fate';
export const BOON_SUITS: readonly Suit[] = ['might', 'life', 'haste', 'fate'];
export interface Boon {
  suit: Suit;
  name: string;
  /** What it does, in plain words. The card shows it under the figure; the index in its corners is painted (scripts/bake-cards.mjs). */
  text: string;
  flavour: string;
  /** The most of it one run may hold; left out, no limit. */
  max?: number;
  /** Hearts; blade damage on every swing, the first and the second (HP); damage on skills (HP). */
  hearts?: number;
  blade?: number;
  opener?: number;
  finisher?: number;
  magic?: number;
  /** Run speed (%), skills sooner (%), dash sooner (%), dashes in the air, the dash's shield (s), safety after a blow (s). */
  speed?: number;
  haste?: number;
  dash?: number;
  airDash?: number;
  shield?: number;
  safe?: number;
  /** Blows turned aside at the start of each bout; falls survived in each; more souls (%); skill points; other cards. */
  ward?: number;
  grave?: number;
  souls?: number;
  points?: number;
  bet?: number;
  /** A heart back after so many blade hits, `per` sooner for each more of the card and never under `least`. */
  thirst?: { every: number; per: number; least: number };
  /** The blade sets its foe alight. */
  burn?: boolean;
}
export type BoonId = string;

const ALL: Record<BoonId, Boon> = {
  whetted: { suit: 'might', name: 'The Moor King', text: '+1 damage with every swing', flavour: 'He has swung it since the flood.', blade: 1 },
  first: { suit: 'might', name: 'The Knife Behind You', text: '+2 damage on your first swing', flavour: 'It was always behind you.', opener: 2 },
  axe: { suit: 'might', name: 'The Headsman', text: '+2 damage on your second swing', flavour: 'He never rushed a neck.', finisher: 2 },
  witch: { suit: 'might', name: 'The Eyeless Sun', text: '+2 damage with every skill', flavour: 'It does not need to see you.', magic: 2 },
  thirst: { suit: 'might', name: 'The Briar Maw', text: 'Every 12 blade hits heal 1 heart', flavour: 'Feed it, and it feeds you.', max: 4, thirst: { every: 12, per: 2, least: 6 } },
  nails: { suit: 'might', name: 'The Cinder Wyrm', text: '+1 damage on your first swing, and it burns', flavour: 'Warm to the touch, once.', max: 1, burn: true, opener: 1 },
  heart: { suit: 'life', name: 'The Drowned Bride', text: '+1 heart', flavour: 'She has no more use for hers.', hearts: 1 },
  moth: { suit: 'life', name: 'The Guardian', text: 'Stops 1 blow in every bout', flavour: 'He forgot whom. Not how.', max: 3, ward: 1 },
  scar: { suit: 'life', name: 'The Bone Colossus', text: 'Safe 0.35 s longer after a blow', flavour: 'What broke grew back wrong.', max: 3, safe: 0.35 },
  grave: { suit: 'life', name: 'The Restless', text: 'Once a bout, survive death with 1 heart', flavour: 'The first grave did not take.', max: 2, grave: 1 },
  rosary: { suit: 'life', name: 'The Maggot Bishop', text: '+2 hearts, −4% speed', flavour: 'There is plenty of him.', hearts: 2, speed: -4 },
  ribs: { suit: 'life', name: 'The Hollow Hart', text: '+1 heart, +4% speed', flavour: 'Still running from something.', max: 4, hearts: 1, speed: 4 },
  crow: { suit: 'haste', name: 'Thousand-Legged King', text: '+7% speed', flavour: 'Most of them are faster.', max: 6, speed: 7 },
  shade: { suit: 'haste', name: 'The Widow of Rime', text: 'Dash again 14% sooner', flavour: 'Gone before the cold is.', max: 4, dash: 14 },
  hour: { suit: 'haste', name: 'Sorenna', text: 'Skills ready 12% sooner', flavour: 'She keeps the hours she stole.', max: 4, haste: 12 },
  mist: { suit: 'haste', name: 'The Ninth Lantern', text: 'Dash shields you 0.06 s longer', flavour: 'You cannot cut a light.', max: 3, shield: 0.06 },
  wing: { suit: 'haste', name: 'The Lord of Flies', text: '+1 dash in the air', flavour: 'Borrowed wings, bad company.', max: 2, airDash: 1 },
  rat: { suit: 'haste', name: 'The Screaming Cricket', text: '+4% speed, skills 6% sooner', flavour: 'It heard you coming.', speed: 4, haste: 6 },
  tithe: { suit: 'fate', name: 'King Aldric', text: '+40% souls from every boss', flavour: 'All that gold, and no one to rule.', max: 4, souls: 40 },
  finger: { suit: 'fate', name: 'The Choir of Glass', text: '+1 skill point', flavour: 'Every mouth knows a secret.', points: 1 },
  dice: { suit: 'fate', name: 'The Gallows King', text: '+2 damage with every swing, −1 heart', flavour: 'He bets with what hangs off him.', blade: 2, hearts: -1 },
  twins: { suit: 'fate', name: 'The Widow of Hooks', text: '+1 heart, +1 damage on your second swing', flavour: 'She wears the last two who asked.', hearts: 1, finisher: 1 },
  crown: { suit: 'fate', name: 'The Marrow Queen', text: '+1 heart, +1 damage, +1 skill damage', flavour: 'She fed an orchard with this.', max: 2, hearts: 1, blade: 1, magic: 1 },
  bet: { suit: 'fate', name: 'The Devoured God', text: 'Two other cards, unseen', flavour: 'It ate the rest of the deck.', max: 3, bet: 2 },
};
export const BOONS: Readonly<Record<BoonId, Readonly<Boon>>> = deepFreeze(ALL);
export const BOON_IDS: readonly BoonId[] = Object.freeze(Object.keys(ALL));

export const BOON_RULES = deepFreeze({
  /** Skill points that come with each choice. */
  points: 1,
  /** Nobody is bet or diced below this (hearts). */
  fewestHearts: 2,
  /** Dashes and skills never come quicker than this share of their own time (ratio). */
  quickest: 0.4,
  /** With several players: how long the others wait for the slowest (s). */
  patience: 75,
});

/** boons.png, baked by scripts/bake-cards.mjs: a card to a cell in the order above, then the back. */
export const BOON_SHEET = deepFreeze({ w: 84, h: 136, cols: 5, window: { x: 12, y: 13, w: 60, h: 90 } });
