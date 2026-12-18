/**
 * The string table (TD-007, first slice; T-076): the skill tree's text, kept out of the screen's templates so it can
 * be translated later without touching code. Each node has its name, its flavour line and one line per rank saying
 * what the node does at that rank (whole, not just the change), which the info pane shows as "now → next".
 *
 * Only the tree's text and the opening film's (T-082) live here so far; the rest of the game's text moves in later
 * slices (TD-007).
 */
export interface NodeText {
  name: string;
  line: string;
  /** What the node does at rank 1, 2, … (each line whole). */
  ranks: readonly string[];
  /** For an ability built in a later step: what it will do. */
  soon?: string;
}

export const NODE_TEXT: Readonly<Record<string, NodeText>> = Object.freeze({
  'rising-arc': { name: 'Rising Arc', line: 'The crescent over your head.', ranks: ['A crescent up over your head: 2 damage, foes thrown back. Recharges in 5 s.'] },
  'keen-edge': { name: 'Keen Edge', line: 'Skeletons fall in two cuts.', ranks: ['Your second chain swing deals +1.', 'Every chain swing deals +1.', 'First cut +1, second cut +2.'] },
  'high-crescent': {
    name: 'High Crescent',
    line: 'Cut them into the air.',
    ranks: ['The Rising Arc deals 3.', 'The Rising Arc deals 3, recharges in 3.5 s and launches foes, which Exposes them.', 'Launching arc deals 3 and recharges in 2.9 s.'],
  },
  'opening-strike': { name: 'Opening Strike', line: 'Strike where the guard fell.', ranks: ['Blade hits on an Exposed foe deal +1, with a gold flash.'] },
  'third-cut': { name: 'Third Cut', line: 'Two cuts, then the hammer.', ranks: ['A third chain swing: a heavy crescent, +1 over the second, that throws foes back and Exposes them.'] },
  'crownfall': { name: 'Crownfall', line: 'A sentence in gold.', ranks: ['A blade drops 36 px ahead for 2 damage, or 3 at half health or lower. Recharges in 7 s.'] },
  'echo-wing': { name: 'Echo Wing', line: 'Even the sky remembers.', ranks: ['Send a crescent out 64 px and back. Deals 1 per pass. Recharges in 6 s.'] },
  'pyre-heart': { name: 'Pyre Heart', line: 'The last fire folds inward.', ranks: ['Flame wings hit both sides for 1. The core flares again for 1 within 18 px. Recharges in 8 s.'] },
  'star-aegis': { name: 'Star Aegis', line: 'Break the siege.', ranks: ['A shield burst deals 2 on both sides and throws lighter foes outward. Recharges in 9 s.'] },
  'rift-cross': { name: 'Rift Cross', line: 'The scar opens twice.', ranks: ['Two cuts cross 24 px ahead for 1 each. Recharges in 5 s.'] },
  'iron-gyre': {
    name: 'Iron Gyre',
    line: 'A spinning ring of steel.',
    ranks: ['A ring of steel spins round you and strikes twice for 1, the second time throwing foes out (Exposed). You can walk and dash out of it. Recharges in 7 s.'],
  },
  'duelists-oath': {
    name: "Duelist's Oath",
    line: 'Keep the rhythm.',
    ranks: ['Blade hits within 1.5 s of the last build Edge (3 pips); at full Edge your blade deals +1. A blow taken clears it. One heart fewer.'],
  },
  'phantom-step': { name: 'Phantom Step', line: 'The phantom cuts your path.', ranks: ['A long dash nothing can touch; your phantom cuts every foe you passed for 1. Recharges in 5 s.'] },
  'fleet-foot': { name: 'Fleet Foot', line: 'Faster feet, sooner dashes.', ranks: ['Run 5% faster; the dash recharges 15% sooner.', 'Run 10% faster; the dash recharges 28% sooner.', 'Keep your speed and cut another 12% off dash recovery.'] },
  'long-shadow': { name: 'Long Shadow', line: 'The echo strikes twice.', ranks: ['The Phantom Step goes a third further.', 'The Phantom Step goes a third further, and the phantom cuts the path twice.', 'The extended double echo deals +1 skill damage.'] },
  'close-call': {
    name: 'Close Call',
    line: 'Dodge late, strike true.',
    ranks: ['A blow that meets your dash: skill recharge −1.5 s, and every foe in sight is Exposed for 1 s. Once per dash.'],
  },
  'second-wind': { name: 'Second Wind', line: 'Dash twice in the air.', ranks: ['One more dash in the air.'] },
  'gale-snare': { name: 'Gale Snare', line: 'The wind brings them back.', ranks: ['A vortex ahead deals 1 and pulls lighter foes toward you. Recharges in 6 s.'] },
  'lingering-shade': {
    name: 'Lingering Shade',
    line: 'A shade fights beside you.',
    ranks: ['A shade stays where you stood and repeats your next 4 swings for their blade damage, for up to 3 s. Recharges in 8 s.'],
  },
  'gale-dancer': { name: 'Gale Dancer', line: 'Your dash is a blade.', ranks: ['Your dash deals 1 to every foe it passes, once a second each. The dash recharges 0.15 s slower.'] },
  'ember-bolt': { name: 'Ember Bolt', line: 'A bolt that bursts.', ranks: ['A bolt of flame that bursts on the first foe for 2. Recharges in 5 s.'] },
  'kindled-will': { name: 'Kindled Will', line: 'Every art burns hotter.', ranks: ['Every skill hit deals +1.', 'Every skill hit deals +1, and every skill recharges 1 s sooner.', 'Skill damage +1 and recovery 1.5 s sooner.'] },
  'twin-bolt': { name: 'Twin Bolt', line: 'Two embers, one breath.', ranks: ['The burst also deals 1 to foes close by.', 'The burst splashes, and a second bolt follows for 1.', 'The first ember strikes for +1 before the echo.'] },
  scorch: { name: 'Scorch', line: 'Fire that lingers.', ranks: ['Every Ember hit sets the foe burning: 1 damage a second, twice.'] },
  'cinder-feast': { name: 'Cinder Feast', line: 'Feed on the flame.', ranks: ['A foe killed by fire leaves a mote that heals 1 heart, once every 20 s.'] },
  'ash-comet': { name: 'Ash Comet', line: 'A coal torn from the sky.', ranks: ['A low comet pierces enemies up to 96 px ahead for 2. Walls stop it. Recharges in 7 s.'] },
  'kindling-pillar': {
    name: 'Kindling Pillar',
    line: 'Fire from the floor.',
    ranks: ['A pillar of fire erupts from the floor ahead for 2 and launches foes (Exposed); a shield cannot stop it. Recharges in 6 s.'],
  },
  wildfire: { name: 'Wildfire', line: 'One spark takes the room.', ranks: ['A foe killed by fire sets every foe near it burning, and Burn lasts 3 s. Every skill recharges 1 s slower.'] },
  'shield-bash': { name: 'Shield Bash', line: 'Charge behind the shield.', ranks: ['A charge behind your guard: 1 damage and a 1.2 s stun. Recharges in 5 s.'] },
  'stout-heart': { name: 'Stout Heart', line: 'One more heart.', ranks: ['One more heart.', 'Two more hearts.', 'Three more hearts.'] },
  'iron-bash': { name: 'Iron Bash', line: 'Through the line.', ranks: ['The bash stuns for 1.8 s.', 'The bash stuns for 1.8 s and carries through the first foe to the second.', 'Pierce the first foe and stun for 2.3 s.'] },
  'aegis-flask': { name: 'Aegis Flask', line: 'Every flask a shield.', ranks: ['An ember flask also grants a ward heart.'] },
  'ward-riposte': { name: 'Ward Riposte', line: 'The shield answers.', ranks: ['When your guard or a ward heart takes a blow, a pulse deals 1 and stuns foes near you. Once a second.'] },
  'frostwake': { name: 'Frostwake', line: 'Even the bells fall silent.', ranks: ['Ice erupts on both sides for 1 and stuns ordinary foes for 1 s. Recharges in 8 s.'] },
  'warding-bell': {
    name: 'Warding Bell',
    line: 'Ring the blows back.',
    ranks: [
      'A bell turns every blow aside for 0.6 s (press again to ring sooner), then rings for 1 + 1 per blow turned (up to 2) and stuns; a blow turned grants a ward heart. A heavy boss blow cracks it. Recharges in 9 s.',
    ],
  },
  'last-stand': {
    name: 'Last Stand',
    line: 'Not yet.',
    ranks: ['A blow that would fell you leaves you at 1 heart and stuns foes near you. Recharges at a shrine or a level. You run 5% slower.'],
  },
  'drawing-cut': { name: 'Drawing Cut', line: 'Strike out of the wind.', ranks: ['The first swing within 0.4 s after a dash deals +1.'] },
  'cinder-wake': { name: 'Cinder Wake', line: 'Your path catches fire.', ranks: ['Your dash leaves burning ground that sets foes burning.'] },
  'hearth-ward': { name: 'Hearth Ward', line: 'Burning foes shield you.', ranks: ['A foe killed by fire grants a ward heart, once every 12 s.'] },
  'anvil-strike': { name: 'Anvil Strike', line: 'Bash, then hammer.', ranks: ['A blade hit on a stunned foe stuns it 0.4 s longer and takes 0.5 s off your skill.'] },
});

/** The tree screen's own words. */
export const TREE_TEXT = Object.freeze({
  title: 'Skill tree',
  cards: 'Skills',
  cardSlot: (slot:number) => 'Slot ' + slot,
  cardLock: 'Locked',
  mastered: 'Mastered',
  equipped: 'Equipped',
  respecMixed: 'Reset all, including other classes?',
  cardHint: {
    touch: 'Tap a card to inspect',
    gamepad: 'A learn · X / Y equip · B close',
    keyboard: 'Click or Enter to learn · 1 / 2 equip · Esc close',
  },
  rankUp: 'Rank up',
  undo: 'Take back',
  branch: { blade: 'Blade', wind: 'Wind', ember: 'Ember', bulwark: 'Bulwark', hybrid: 'Hybrids' },
  kind: { ability: 'Skill', stat: 'Stat', upgrade: 'Upgrade', notable: 'Notable', keystone: 'Keystone', root: 'Root skill', hybrid: 'Hybrid keystone' },
  points: (n: number) => (n === 1 ? '1 point' : `${n} points`),
  level: (n: number) => `Lv ${n}`,
  souls: (n: number) => `${n} souls`,
  rank: (r: number, of: number) => `Rank ${r}/${of}`,
  cost: (n: number) => (n === 1 ? 'Costs 1 point' : `Costs ${n} points`),
  free: 'Free (class skill)',
  now: 'Now',
  next: 'Next',
  learn: 'Learn',
  maxed: 'Fully learned',
  needs: (n: number, branch: string) => `Needs ${n} owned in ${branch}`,
  soon: 'Coming soon',
  pending: 'Learned this visit: choose it again to take it back',
  pendingMore: (rank: number) => `Learned this visit: choose it again for rank ${rank}, once more to take it all back`,
  slotted: (n: number) => `In slot ${n}`,
  setSlot: (n: number) => `Set as slot ${n}`,
  respec: (n: number) => `Respec · ${n} souls`,
  respecAway: 'Respec: at a shrine',
  respecNone: 'Nothing to unlearn',
  respecSure: (n: number) => `Press again: respec for ${n} souls`,
  respecArmed: (n: number) => `A respec takes back every point for ${n} souls. Press Respec again to do it.`,
  close: 'Close',
  learned: (name: string) => `Learned ${name}.`,
  learnedSlotted: (name: string) => `Learned ${name}. It is in slot 2.`,
  refunded: (name: string) => `Took back ${name}.`,
  poor: 'Not enough points yet.',
  locked: 'Meet the requirements above to unlock.',
  needed: 'Other skills you hold need this one.',
  notPending: 'Learned before this visit: a respec at a shrine takes it back.',
  slottedNote: (name: string, n = 1) => `${name} is in slot ${n}.`,
  notAbility: 'Only a skill goes in a slot.',
  slotLearn: 'Learn it first, then put it in a slot.',
  slotOnly: 'Slot 1 always holds a skill: put another skill in slot 1 first.',
  respecDone: (n: number) => `Every point is back. The respec cost ${n} souls.`,
  respecPoor: (n: number) => `A respec costs ${n} souls.`,
  firstLevel: 'Skill point! Press P',
  firstLevelPad: 'Skill point! Press LS',
  firstLevelTouch: 'Skill point! Pause, then Skills',
  pipKey: (n: number, key: string) => (key ? `+${n} · ${key}` : `+${n}`),
  breakpoint: (foe: string, a: number, b: number, what: string) => `${foe}: ${a}→${b} ${what}`,
});

/** The opening film's words (T-082): its name, the control bar, the paused layer, the Watch prompt and the text mode. */
export const OPENING_TEXT = Object.freeze({
  title: 'The Fall of the Golden Crown',
  kicker: 'The opening',
  watch: 'Watch the opening',
  skip: 'Skip',
  pause: 'Pause',
  play: 'Play',
  paused: 'Paused',
  resume: 'Resume',
  mute: 'Mute',
  captions: 'Captions',
  soundOff: 'The sound is off in Settings',
  textMode: 'The film could not play, so its words follow.',
});
